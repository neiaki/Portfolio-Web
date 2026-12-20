#!/usr/bin/env python3
"""Pull sync Supabase cloud -> PostgreSQL internal VPS (satu arah, anti-konflik).

Sumber kebenaran untuk arah ini adalah baris cloud pada tabel `projects`,
`certificates`, dan `profile` SAJA (post_views dan api_cache tidak pernah
disentuh skrip ini). Kredensial cloud dari file env MIGRATION_ENV
(bawaan /opt/ekiportfolio/migration.env); baris VPS dibaca/ditulis lewat
postgrest-proxy internal memakai JWT service_role internal dari
STAGING_ENV (bawaan /opt/ekiportfolio/staging.env).

Aturan tiga arah berbasis hash stabil per baris (hash kanonis JSON baris)
yang tersimpan di file state JSON STATE_FILE (bawaan
/opt/ekiportfolio/sync-state.json):

- Row cloud belum ada di VPS            -> terapkan (insert).
- Hash VPS == hash tersinkron terakhir  -> VPS belum berubah sejak sinkron
  terakhir; terapkan perubahan cloud (upsert).
- Hash cloud == hash tersinkron terakhir, hash VPS berubah -> VPS diubah
  lokal (mis. lewat studio internal): biarkan, pull tidak menimpa.
- Hash berubah di KEDUA sisi sejak sinkron terakhir dan berbeda satu sama
  lain -> KONFLIK: row dilewati, konflik dicatat (id + tabel) ke log,
  row lain tetap diproses. Nilai VPS dipertahankan.
- Kedua sisi berubah identik            -> adopsi hash baru, tanpa tulis.
- Belum pernah sinkron (tanpa hash tersinkron): bila kedua sisi sudah sama
  persis, adopsi hash-nya; bila berbeda, perlakukan sebagai konflik.
- Row hilang di cloud: hapus dari VPS hanya bila hash VPS masih sama
  dengan hash tersinkron terakhir; bila VPS berubah lokal lebih dulu,
  itu konflik (dilewati). Row yang hanya ada di VPS dan belum pernah
  tersinkron tidak pernah dihapus.

Sebelum row cloud diterapkan, berkas bucket yang dirujuk field URL-nya
diunduh dulu ke FILES_ROOT (bawaan /opt/ekiportfolio/files) bila belum ada
di sana, lalu URL dinormalisasi ke bentuk /files/<bucket>/<kunci>.

File lock non-blocking pada STATE_FILE + ".lock": proses kedua langsung
berhenti (exit 2) bila sinkron lain masih berjalan. Hanya pustaka standar.
"""
import fcntl
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

TABLES = ("profile", "projects", "certificates")
URL_FIELDS = {
    "profile": ["avatar_url", "cv_url"],
    "projects": ["thumbnail_url", "screenshots"],
    "certificates": ["thumbnail_url", "certificate_url"],
}
LOCK_CONFLICT_LOG = None  # diisi main()


def parse_env(path):
    d = {}
    for line in Path(path).read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        d[k.strip()] = v.strip().strip('"').strip("'")
    return d


def fail(msg):
    print(f"SYNC_ERROR {msg}", file=sys.stderr)
    sys.exit(1)


def canon(value):
    """Bentuk kanonis nilai untuk hashing stabil antar dua PostgREST."""
    if isinstance(value, dict):
        return {k: canon(value[k]) for k in sorted(value)}
    if isinstance(value, list):
        return [canon(v) for v in value]
    if isinstance(value, bool):
        return value
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, str) and "T" in value:
        s = value.strip()
        try:
            from datetime import datetime as _dt

            parsed = _dt.fromisoformat(s[:-1] + "+00:00" if s.endswith("Z") else s)
        except ValueError:
            return value
        if parsed.tzinfo is not None:
            return {"$ts": int(parsed.timestamp() * 1_000_000)}
    return value


def hash_row(row):
    canonical = canon(row)
    if isinstance(canonical, dict):
        # Cloud dan VPS bisa berbeda daftar kolom (mis. description_en hanya
        # ada di VPS dengan nilai null). Kunci hilang == nilai null untuk
        # maksud hash baris, jadi buang kunci null di level baris.
        canonical = {k: v for k, v in canonical.items() if v is not None}
    blob = json.dumps(canonical, sort_keys=True, separators=(",", ":"))
    import hashlib

    return hashlib.sha256(blob.encode()).hexdigest()


class Rest:
    def __init__(self, base, key):
        self.base = base.rstrip("/")
        self.key = key

    def request(self, method, path, data=None, headers=None, timeout=120):
        hd = {"apikey": self.key, "Authorization": f"Bearer {self.key}"}
        if headers:
            hd.update(headers)
        body = data
        if isinstance(data, (dict, list)):
            body = json.dumps(data).encode()
            hd.setdefault("Content-Type", "application/json")
        req = urllib.request.Request(
            self.base + path, data=body, headers=hd, method=method
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read()
                return resp.status, raw
        except urllib.error.HTTPError as e:
            detail = e.read()[:300].decode("utf-8", "replace")
            raise RuntimeError(f"{method} {path} HTTP {e.code}: {detail}") from e

    def fetch_all(self, table):
        rows = []
        offset = 0
        while True:
            q = urllib.parse.urlencode(
                {"order": "id.asc", "limit": 1000, "offset": offset}
            )
            _, raw = self.request("GET", f"/rest/v1/{table}?{q}")
            page = json.loads(raw)
            rows.extend(page)
            if len(page) < 1000:
                return rows
            offset += 1000

    def fetch_one(self, table, row_id):
        q = urllib.parse.urlencode({"id": f"eq.{row_id}", "limit": 1})
        _, raw = self.request("GET", f"/rest/v1/{table}?{q}")
        rows = json.loads(raw)
        return rows[0] if rows else None

    def upsert(self, table, row):
        self.request(
            "POST",
            f"/rest/v1/{table}?on_conflict=id",
            row,
            headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
        )

    def delete(self, table, row_id):
        q = urllib.parse.urlencode({"id": f"eq.{row_id}"})
        self.request(
            "DELETE",
            f"/rest/v1/{table}?{q}",
            headers={"Prefer": "return=minimal"},
        )


def proxy_base_url(proxy_container):
    proc = subprocess.run(
        [
            "docker",
            "inspect",
            "-f",
            "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}",
            proxy_container,
        ],
        capture_output=True,
        text=True,
        timeout=30,
    )
    ip = proc.stdout.strip()
    if proc.returncode != 0 or not ip:
        fail(f"IP container {proxy_container} tidak ditemukan")
    return f"http://{ip}:3000"


def cloud_file_ref(cloud_base, value):
    """(bucket, key) bila value URL publik Supabase Storage, else None."""
    if not isinstance(value, str):
        return None
    prefix = cloud_base.rstrip("/") + "/storage/v1/object/public/"
    if not value.startswith(prefix):
        return None
    rest = value[len(prefix):]
    bucket, sep, key = rest.partition("/")
    if not sep or bucket not in ("certificates", "projects"):
        return None
    return bucket, urllib.parse.unquote(key)


def normalize_value(cloud_base, value):
    ref = cloud_file_ref(cloud_base, value)
    if ref:
        return f"/files/{ref[0]}/{ref[1]}"
    return value


def normalize_row(cloud_base, table, row):
    out = dict(row)
    for field in URL_FIELDS.get(table, []):
        if field not in out:
            continue
        v = out[field]
        if isinstance(v, list):
            out[field] = [normalize_value(cloud_base, x) for x in v]
        else:
            out[field] = normalize_value(cloud_base, v)
    return out


def contained_dest(files_root, bucket, key):
    """Path tujuan unduhan yang wajib berada di dalam root bucket.

    Kunci objek berasal dari URL penyimpanan pada baris cloud dan sudah
    di-unquote oleh cloud_file_ref, jadi segmen ".." hasil dekode tidak
    boleh luput ke luar FILES_ROOT. Gagal tertutup: lempar ValueError
    sebelum fetch apa pun dilakukan.
    """
    root = Path(files_root).resolve()
    bucket_root = (root / bucket).resolve()
    if bucket_root.parent != root:
        raise ValueError(f"bucket di luar files root: {bucket!r}")
    dest = (bucket_root / key).resolve()
    if dest != bucket_root and bucket_root not in dest.parents:
        raise ValueError(f"kunci penyimpanan keluar dari root bucket: {key!r}")
    return dest


def download_referenced_files(cloud, cloud_base, files_root, table, raw_row):
    """Unduh objek cloud yang dirujuk row mentah sebelum row diterapkan."""
    downloaded = 0
    for field in URL_FIELDS.get(table, []):
        v = raw_row.get(field)
        values = v if isinstance(v, list) else [v]
        for item in values:
            ref = cloud_file_ref(cloud_base, item)
            if not ref:
                continue
            bucket, key = ref
            dest = contained_dest(files_root, bucket, key)
            if dest.is_file() and dest.stat().st_size > 0:
                continue
            quoted = "/".join(
                urllib.parse.quote(seg, safe="") for seg in key.split("/")
            )
            _, raw = cloud.request(
                "GET",
                f"/storage/v1/object/{urllib.parse.quote(bucket, safe='')}/{quoted}",
                timeout=300,
            )
            dest.parent.mkdir(parents=True, exist_ok=True)
            tmp = dest.with_suffix(dest.suffix + ".tmp")
            tmp.write_bytes(raw)
            tmp.replace(dest)
            downloaded += 1
    return downloaded


def log_conflict(table, row_id, reason):
    line = (
        f"{datetime.now(timezone.utc).isoformat()} CONFLICT table={table} "
        f"id={row_id} reason={reason}"
    )
    print(line, flush=True)
    path = LOCK_CONFLICT_LOG
    if path:
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, "a") as f:
            f.write(line + "\n")


def load_state(path):
    if path.exists():
        try:
            data = json.loads(path.read_text())
            if isinstance(data, dict) and isinstance(data.get("rows"), dict):
                return data
        except (ValueError, OSError):
            pass
    return {"rows": {t: {} for t in TABLES}}


def save_state(path, state):
    state = dict(state)
    for t in TABLES:
        state["rows"].setdefault(t, {})
    state["updated_at"] = datetime.now(timezone.utc).isoformat()
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(state, indent=2, sort_keys=True))
    tmp.replace(path)


def main():
    global LOCK_CONFLICT_LOG
    mig_path = os.environ.get("MIGRATION_ENV", "/opt/ekiportfolio/migration.env")
    staging_path = os.environ.get("STAGING_ENV", "/opt/ekiportfolio/staging.env")
    files_root = Path(os.environ.get("FILES_ROOT", "/opt/ekiportfolio/files"))
    state_path = Path(
        os.environ.get("STATE_FILE", "/opt/ekiportfolio/sync-state.json")
    )
    LOCK_CONFLICT_LOG = Path(
        os.environ.get(
            "CONFLICT_LOG", "/opt/ekiportfolio/logs/sync-conflicts.log"
        )
    )
    proxy_container = os.environ.get(
        "PROXY_CONTAINER", "ekiportfolio-staging-postgrest-proxy-1"
    )

    lock_path = state_path.with_suffix(".json.lock")
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    lock_fh = open(lock_path, "w")
    try:
        fcntl.flock(lock_fh, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        print("SYNC_LOCKED proses sinkron lain masih berjalan", file=sys.stderr)
        sys.exit(2)

    mig = parse_env(mig_path)
    staging = parse_env(staging_path)
    cloud_url = mig.get("CLOUD_SUPABASE_URL", "")
    cloud_key = mig.get("CLOUD_SUPABASE_SERVICE_KEY") or mig.get(
        "CLOUD_SUPABASE_ANON_KEY", ""
    )
    vps_key = staging.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not cloud_url or not cloud_key:
        fail(f"kredensial cloud tidak lengkap di {mig_path}")
    if not vps_key:
        fail(f"JWT service_role internal tidak ada di {staging_path}")

    cloud = Rest(cloud_url, cloud_key)
    vps = Rest(proxy_base_url(proxy_container), vps_key)

    state = load_state(state_path)
    state.setdefault("rows", {})
    for t in TABLES:
        state["rows"].setdefault(t, {})

    totals = {
        "applied": 0,
        "adopted": 0,
        "deleted": 0,
        "conflicts": 0,
        "kept_local": 0,
        "files_downloaded": 0,
    }

    for table in TABLES:
        cloud_raw = {r["id"]: r for r in cloud.fetch_all(table)}
        cloud_rows = {
            rid: normalize_row(cloud_url, table, r) for rid, r in cloud_raw.items()
        }
        vps_rows = {r["id"]: r for r in vps.fetch_all(table)}
        state_h = state["rows"][table]

        applied = adopted = deleted = conflicts = kept = 0

        for rid, crow in cloud_rows.items():
            hc = hash_row(crow)
            if rid not in vps_rows:
                totals["files_downloaded"] += download_referenced_files(
                    cloud, cloud_url, files_root, table, cloud_raw[rid]
                )
                vps.upsert(table, crow)
                readback = vps.fetch_one(table, rid)
                state_h[rid] = hash_row(readback) if readback else hc
                applied += 1
                continue
            hv = hash_row(vps_rows[rid])
            hs = state_h.get(rid)
            if hs is None:
                if hc == hv:
                    state_h[rid] = hc
                    adopted += 1
                else:
                    log_conflict(table, rid, "never-synced-diverged")
                    conflicts += 1
            elif hv == hs and hc == hs:
                pass
            elif hv == hs:
                totals["files_downloaded"] += download_referenced_files(
                    cloud, cloud_url, files_root, table, cloud_raw[rid]
                )
                vps.upsert(table, crow)
                readback = vps.fetch_one(table, rid)
                state_h[rid] = hash_row(readback) if readback else hc
                applied += 1
            elif hc == hs:
                kept += 1  # berubah hanya di VPS; pull tidak menimpa
            elif hc == hv:
                state_h[rid] = hc
                adopted += 1
            else:
                log_conflict(table, rid, "both-changed")
                conflicts += 1

        for rid, vrow in vps_rows.items():
            if rid in cloud_rows:
                continue
            hs = state_h.get(rid)
            if hs is None:
                kept += 1  # row lokal VPS yang belum pernah tersinkron
            elif hash_row(vrow) == hs:
                vps.delete(table, rid)
                state_h.pop(rid, None)
                deleted += 1
            else:
                log_conflict(table, rid, "cloud-deleted-vps-changed")
                conflicts += 1

        totals["applied"] += applied
        totals["adopted"] += adopted
        totals["deleted"] += deleted
        totals["conflicts"] += conflicts
        totals["kept_local"] += kept
        print(
            f"SYNC table={table} applied={applied} adopted={adopted} "
            f"deleted={deleted} conflicts={conflicts} kept_local={kept}"
        )

    save_state(state_path, state)
    print(
        "SYNC_OK applied={applied} adopted={adopted} deleted={deleted} "
        "conflicts={conflicts} kept_local={kept_local} "
        "files_downloaded={files_downloaded}".format(**totals)
    )


if __name__ == "__main__":
    main()
