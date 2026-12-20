#!/usr/bin/env python3
"""Backup dump PostgreSQL internal VPS ke Supabase Storage (bucket db-backups).

Alur: pg_dump format custom dari container db VPS (docker exec) -> berkas
dump sementara lokal -> unggah ke bucket `db-backups` di Supabase Storage
dengan kredensial cloud dari file env yang path-nya ditentukan variabel
lingkungan proses MIGRATION_ENV (bawaan: /opt/ekiportfolio/migration.env,
berisi CLOUD_SUPABASE_URL dan CLOUD_SUPABASE_SERVICE_KEY) -> verifikasi
ukuran objek remote sama dengan berkas lokal -> dump lokal dihapus.
Bila unggahan atau verifikasi gagal, proses berhenti dengan exit != 0 dan
dump lokal SENGAJA tidak dihapus agar bisa diperiksa/diunggah ulang manual.

Retensi berdasarkan nama berkas bertanda waktu UTC
(portfolio-YYYYMMDDTHHMMSSZ.dump):
- hari berjalan (UTC): simpan 96 dump terakhir;
- 14 hari sebelumnya: simpan satu dump pertama (paling awal) per hari;
- selain itu dihapus dari bucket db-backups.
Nama yang tidak cocok pola timestamp tidak pernah dihapus oleh pruning.

Hanya pustaka standar Python. Tanpa Dependensi baru di host.
Dijalankan cron VPS setiap 15 menit (lihat db/README.md).
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

BUCKET = "db-backups"
KEEP_TODAY = 96
KEEP_DAILY_DAYS = 14
NAME_RE = re.compile(r"^portfolio-(\d{8}T\d{6}Z)\.dump$")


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
    print(f"BACKUP_ERROR {msg}", file=sys.stderr)
    sys.exit(1)


class Cloud:
    def __init__(self, base_url, service_key):
        self.base = base_url.rstrip("/")
        self.key = service_key

    def request(self, method, path, data=None, headers=None, timeout=120):
        hd = {
            "apikey": self.key,
            "Authorization": f"Bearer {self.key}",
        }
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

    def buckets_info(self):
        _, raw = self.request("GET", "/storage/v1/bucket")
        return {b.get("id"): b.get("public") for b in json.loads(raw)}

    def _require_private(self, info):
        # Bucket backup berisi dump database; visibilitas publik apa pun
        # (atau tidak terverifikasi) harus menggagalkan backup, bukan
        # sekadar dicatat. Hanya False eksplisit yang diterima.
        if info.get(BUCKET) is not False:
            raise RuntimeError(
                f"bucket {BUCKET} tidak terverifikasi privat "
                f"(public={info.get(BUCKET)!r}); backup ditolak"
            )

    def ensure_bucket(self):
        info = self.buckets_info()
        if BUCKET in info:
            self._require_private(info)
            return "exists"
        try:
            self.request(
                "POST", "/storage/v1/bucket", {"name": BUCKET, "public": False}
            )
            return "created"
        except RuntimeError as e:
            if "already exists" in str(e) or "409" in str(e):
                self._require_private(self.buckets_info())
                return "exists"
            raise

    def list_objects(self, prefix=""):
        out = {}
        offset = 0
        while True:
            _, raw = self.request(
                "POST",
                f"/storage/v1/object/list/{urllib.parse.quote(BUCKET, safe='')}",
                {
                    "prefix": prefix,
                    "limit": 1000,
                    "offset": offset,
                    "sortBy": {"column": "name", "order": "asc"},
                },
            )
            page = json.loads(raw)
            for entry in page:
                if entry.get("id") is None:
                    continue  # folder, bukan objek berkas
                meta = entry.get("metadata") or {}
                out[entry["name"]] = meta.get("size")
            if len(page) < 1000:
                return out
            offset += 1000

    def upload(self, name, data):
        quoted = urllib.parse.quote(name, safe="/")
        self.request(
            "POST",
            f"/storage/v1/object/{urllib.parse.quote(BUCKET, safe='')}/{quoted}",
            data,
            headers={
                "Content-Type": "application/octet-stream",
                "x-upsert": "true",
            },
            timeout=300,
        )

    def delete(self, name):
        quoted = urllib.parse.quote(name, safe="/")
        self.request(
            "DELETE",
            f"/storage/v1/object/{urllib.parse.quote(BUCKET, safe='')}/{quoted}",
        )


def pg_dump_bytes(db_container, db_user, db_name):
    proc = subprocess.run(
        ["docker", "exec", db_container, "pg_dump", "-U", db_user, "-d", db_name, "-Fc"],
        capture_output=True,
        timeout=600,
    )
    if proc.returncode != 0:
        fail(
            "pg_dump gagal rc="
            f"{proc.returncode}: {proc.stderr[:500].decode('utf-8', 'replace')}"
        )
    if not proc.stdout:
        fail("pg_dump menghasilkan output kosong")
    return proc.stdout


def parse_name_ts(name):
    m = NAME_RE.match(name)
    if not m:
        return None
    try:
        dt = datetime.strptime(m.group(1), "%Y%m%dT%H%M%SZ").replace(
            tzinfo=timezone.utc
        )
    except ValueError:
        return None
    return dt


def plan_prune(names, now):
    """Kembalikan daftar nama dump yang boleh dihapus sesuai retensi."""
    dumps = []
    for name in names:
        ts = parse_name_ts(name)
        if ts is not None:
            dumps.append((ts, name))
    dumps.sort()  # lama -> baru
    today = now.date()
    keep = set()
    today_dumps = [n for ts, n in dumps if ts.date() == today]
    keep.update(today_dumps[-KEEP_TODAY:])
    first_of_day = {}
    for ts, name in dumps:
        first_of_day.setdefault(ts.date(), name)
    for day, name in first_of_day.items():
        if day == today:
            continue
        if 1 <= (today - day).days <= KEEP_DAILY_DAYS:
            keep.add(name)
    return [name for _, name in dumps if name not in keep]


def main():
    mig_path = os.environ.get("MIGRATION_ENV", "/opt/ekiportfolio/migration.env")
    staging_path = os.environ.get("STAGING_ENV", "/opt/ekiportfolio/staging.env")
    mig = parse_env(mig_path)
    cloud_url = mig.get("CLOUD_SUPABASE_URL", "")
    service_key = mig.get("CLOUD_SUPABASE_SERVICE_KEY") or mig.get(
        "CLOUD_SUPABASE_ANON_KEY", ""
    )
    if not cloud_url or not service_key:
        fail(f"kredensial cloud tidak lengkap di {mig_path}")

    staging = parse_env(staging_path) if Path(staging_path).exists() else {}
    db_container = os.environ.get("DB_CONTAINER", "ekiportfolio-staging-db-1")
    db_user = os.environ.get("POSTGRES_USER") or staging.get("POSTGRES_USER", "postgres")
    db_name = os.environ.get("POSTGRES_DB") or staging.get("POSTGRES_DB", "portfolio")

    cloud = Cloud(cloud_url, service_key)
    bucket_state = cloud.ensure_bucket()

    now = datetime.now(timezone.utc)
    filename = "portfolio-" + now.strftime("%Y%m%dT%H%M%SZ") + ".dump"

    dump = pg_dump_bytes(db_container, db_user, db_name)

    tmp_dir = os.environ.get("BACKUP_TMPDIR", "/tmp")
    tmp = tempfile.NamedTemporaryFile(
        prefix="portfolio-", suffix=".dump", dir=tmp_dir, delete=False
    )
    tmp_path = Path(tmp.name)
    try:
        tmp.write(dump)
        tmp.close()
        local_size = tmp_path.stat().st_size
        try:
            cloud.upload(filename, dump)
        except Exception as e:  # gagal unggah: dump lokal dipertahankan
            fail(f"unggah gagal ({e}); dump lokal dipertahankan di {tmp_path}")
        remote = cloud.list_objects("")
        remote_size = remote.get(filename)
        if remote_size != local_size:
            fail(
                f"verifikasi ukuran gagal: lokal={local_size} remote={remote_size} "
                f"(nama {filename}); dump lokal dipertahankan di {tmp_path}"
            )
    except SystemExit:
        raise
    except Exception as e:
        fail(f"proses backup gagal ({e}); dump lokal dipertahankan di {tmp_path}")

    tmp_path.unlink(missing_ok=True)

    pruned = plan_prune(list(remote.keys()), now)
    for name in pruned:
        cloud.delete(name)

    print(
        f"BACKUP_OK file={filename} bytes={local_size} bucket={bucket_state} "
        f"remote_total={len(remote) - len(pruned)} pruned={len(pruned)}"
    )


if __name__ == "__main__":
    main()
