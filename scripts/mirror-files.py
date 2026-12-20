#!/usr/bin/env python3
"""Mirror satu arah berkas VPS -> Supabase Storage (bucket certificates/projects).

Sumber: direktori host FILES_ROOT (bawaan /opt/ekiportfolio/files, dapat
diubah lewat variabel lingkungan proses FILES_ROOT), subfolder
`certificates` dan `projects`, rekursif. Kunci objek remote adalah path
relatif dari subfolder bucket tersebut.

Aturan: berkas diunggah hanya bila objek remote tidak ada, atau ukurannya
berbeda, atau etag remote (MD5 berkas) berbeda dari MD5 berkas lokal.
Unggahan memakai header x-upsert. Objek remote TIDAK PERNAH dihapus oleh
skrip ini pada fase ini.

Kredensial cloud dari file env MIGRATION_ENV (bawaan
/opt/ekiportfolio/migration.env). Hanya pustaka standar Python.
"""
import hashlib
import json
import mimetypes
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

BUCKETS = ["certificates", "projects"]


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
    print(f"MIRROR_ERROR {msg}", file=sys.stderr)
    sys.exit(1)


class Cloud:
    def __init__(self, base_url, service_key):
        self.base = base_url.rstrip("/")
        self.key = service_key

    def request(self, method, path, data=None, headers=None, timeout=300):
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
                return resp.status, resp.read()
        except urllib.error.HTTPError as e:
            detail = e.read()[:300].decode("utf-8", "replace")
            raise RuntimeError(f"{method} {path} HTTP {e.code}: {detail}") from e

    def list_bucket_recursive(self, bucket):
        """{key: (size, etag_md5_lower_atau_None)} untuk semua objek bucket."""
        out = {}
        queue = [""]
        quoted_bucket = urllib.parse.quote(bucket, safe="")
        while queue:
            prefix = queue.pop()
            offset = 0
            while True:
                _, raw = self.request(
                    "POST",
                    f"/storage/v1/object/list/{quoted_bucket}",
                    {
                        "prefix": prefix,
                        "limit": 1000,
                        "offset": offset,
                        "sortBy": {"column": "name", "order": "asc"},
                    },
                )
                page = json.loads(raw)
                for entry in page:
                    name = entry["name"]
                    full = prefix + name
                    if entry.get("id") is None:
                        queue.append(full + "/")
                        continue
                    meta = entry.get("metadata") or {}
                    etag = (meta.get("eTag") or "").strip().strip('"').lower() or None
                    out[full] = (meta.get("size"), etag)
                if len(page) < 1000:
                    break
                offset += 1000
        return out

    def upload(self, bucket, key, data, content_type):
        quoted = "/".join(
            urllib.parse.quote(seg, safe="") for seg in key.split("/")
        )
        self.request(
            "POST",
            f"/storage/v1/object/{urllib.parse.quote(bucket, safe='')}/{quoted}",
            data,
            headers={"Content-Type": content_type, "x-upsert": "true"},
        )


def md5_hex(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    mig_path = os.environ.get("MIGRATION_ENV", "/opt/ekiportfolio/migration.env")
    files_root = Path(os.environ.get("FILES_ROOT", "/opt/ekiportfolio/files"))
    mig = parse_env(mig_path)
    cloud_url = mig.get("CLOUD_SUPABASE_URL", "")
    service_key = mig.get("CLOUD_SUPABASE_SERVICE_KEY") or mig.get(
        "CLOUD_SUPABASE_ANON_KEY", ""
    )
    if not cloud_url or not service_key:
        fail(f"kredensial cloud tidak lengkap di {mig_path}")
    if not files_root.is_dir():
        fail(f"FILES_ROOT tidak ditemukan: {files_root}")

    cloud = Cloud(cloud_url, service_key)
    for bucket in BUCKETS:
        local_dir = files_root / bucket
        local_files = {}
        if local_dir.is_dir():
            for p in sorted(local_dir.rglob("*")):
                if p.is_file():
                    key = p.relative_to(local_dir).as_posix()
                    local_files[key] = p

        remote_before = cloud.list_bucket_recursive(bucket)
        remote_before_bytes = sum(s or 0 for s, _ in remote_before.values())

        uploaded = 0
        uploaded_bytes = 0
        skipped = 0
        for key, path in local_files.items():
            size = path.stat().st_size
            remote = remote_before.get(key)
            if remote is not None:
                rsize, retag = remote
                if rsize == size:
                    if retag is None or retag == md5_hex(path):
                        skipped += 1
                        continue
            data = path.read_bytes()
            ctype = mimetypes.guess_type(key)[0] or "application/octet-stream"
            cloud.upload(bucket, key, data, ctype)
            uploaded += 1
            uploaded_bytes += size

        remote_after = cloud.list_bucket_recursive(bucket)
        remote_after_bytes = sum(s or 0 for s, _ in remote_after.values())
        print(
            f"MIRROR bucket={bucket} local_files={len(local_files)} "
            f"uploaded={uploaded} uploaded_bytes={uploaded_bytes} "
            f"skipped_unchanged={skipped} "
            f"remote_before_objects={len(remote_before)} "
            f"remote_before_bytes={remote_before_bytes} "
            f"remote_after_objects={len(remote_after)} "
            f"remote_after_bytes={remote_after_bytes} deleted=0"
        )
    print("MIRROR_OK")


if __name__ == "__main__":
    main()
