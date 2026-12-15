#!/usr/bin/env python3
"""Uji paritas deterministik Go vs TypeScript (jalur rollback).

Prasyarat:
  - Backend Go jalan di GO_URL (default :8080).
  - Next jalan di NEXT_URL (default :3000) TANPA BACKEND_API_URL,
    supaya yang melayani route TypeScript di src/app/api/**.
  - Kedua proses memakai env yang sama (terutama BRILLIANT_*) agar
    respons deterministiknya sebanding.

Hanya endpoint deterministik yang diperiksa (tanpa upstream volatil):
posts (en+id), now-reading, profile, brilliant, views 404, health tidak termasuk
(health hanya ada di Go). Perbandingan: status + JSON ter-parse sama.
Kegagalan koneksi (status 0) TIDAK PERNAH dianggap identik — server yang
mati harus gagal dengan keras, bukan lolos sebagai "sama-sama error".

Pakai: python3 backend/scripts/parity.py [GO_URL] [NEXT_URL]
Exit 1 bila ada perbedaan.
"""
import json
import sys
import urllib.error
import urllib.request

GO = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080"
NEXT = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:3000"

ENDPOINTS = [
    "/api/posts",
    "/api/posts?locale=id",
    "/api/now-reading",
    "/api/profile",
    "/api/brilliant",
    "/api/views/slug-yang-pasti-tidak-ada",
]


def fetch(url: str):
    try:
        with urllib.request.urlopen(url, timeout=60) as r:
            return r.status, json.loads(r.read().decode("utf-8", "ignore") or "null")
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "ignore")
        try:
            return e.code, json.loads(body or "null")
        except json.JSONDecodeError:
            return e.code, {"_raw": body[:200]}
    except Exception as e:  # server mati, dns, timeout
        return 0, {"_error": str(e)}


def main() -> int:
    failed = 0
    for path in ENDPOINTS:
        gs, gb = fetch(GO + path)
        ns, nb = fetch(NEXT + path)
        same = gs != 0 and ns != 0 and gs == ns and gb == nb
        print(f"{'OK  ' if same else 'DIFF'} {path}: Go={gs} TS={ns}")
        if not same:
            failed += 1
            print(f"  Go: {json.dumps(gb, ensure_ascii=False)[:300]}")
            print(f"  TS: {json.dumps(nb, ensure_ascii=False)[:300]}")
    print(f"\n{len(ENDPOINTS) - failed}/{len(ENDPOINTS)} endpoint identik")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
