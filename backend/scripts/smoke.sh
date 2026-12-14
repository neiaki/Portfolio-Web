#!/usr/bin/env bash
# Smoke test live untuk backend Go.
# Pakai:  BASE_URL=http://localhost:8080 bash scripts/smoke.sh
# Aman dipanggil berkali-kali: hanya GET + POST contact yang sengaja ditolak
# validasinya (tidak pernah benar-benar mengirim email / tidak increment view).
set -u

BASE_URL="${BASE_URL:-http://localhost:8080}"
fail=0

check() {
  local expect="$1" method="$2" path="$3" data="${4:-}" ctype="${5:-}"
  local args=(-s -o /dev/null -w '%{http_code}' -X "$method" --max-time 60)
  [ -n "$ctype" ] && args+=(-H "Content-Type: $ctype")
  [ -n "$data" ] && args+=(--data "$data")
  local code
  code=$(curl "${args[@]}" "$BASE_URL$path")
  if [ "$code" = "$expect" ]; then
    echo "OK   $method $path → $code"
  else
    echo "FAIL $method $path → $code (harap $expect)"; fail=1
  fi
}

# Varian dengan beberapa status yang sah (upstream/config-dependent):
# route harus ADA (bukan 404) dengan salah satu status ini.
check_any() {
  local path="$1"; shift
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 "$BASE_URL$path")
  for expect in "$@"; do
    if [ "$code" = "$expect" ]; then
      echo "OK   GET $path → $code"
      return
    fi
  done
  echo "FAIL GET $path → $code (harap salah satu: $*)"; fail=1
}

check 200 GET /healthz
check 200 GET /api/posts
check 200 GET /api/now-reading
check 200 GET /api/profile
check 200 GET /api/projects
check 200 GET /api/certificates
check 200 GET /api/github
check 200 GET /api/devto
check 200 GET /api/medium
check 200 GET /api/spotify
check 200 GET /api/wakatime
check 200 GET /api/router-usage
# Config/upstream-dependent: brilliant 503 bila BRILLIANT_* kosong;
# duolingo/monkeytype 500 {error:true} bila upstream gagal; weather 503.
check_any /api/brilliant 200 503
check_any /api/duolingo 200 500
check_any /api/monkeytype 200 500
check_any /api/weather 200 503
check 200 GET /api/market/us
check 200 GET /api/market/id
check 200 GET /api/market/global
check 200 GET /api/market/rates
check 200 GET /api/market/forex
check 200 GET /api/market/commodities
check 200 GET /api/market/crypto
check 200 GET /api/market/etf
# Slug artikel nyata harus 200 (atau 404 hanya bila folder content tidak terpasang)
check 200 GET /api/views/building-this-portfolio
check 404 GET /api/views/slug-yang-pasti-tidak-ada
check 400 GET "/api/views/Slug_Buruk!"
check 404 GET /api/projects/slug-yang-pasti-tidak-ada
# POST aman: ditolak validasi sebelum menyentuh upstream/increment
check 415 POST /api/contact '{}' 'text/plain'
check 404 POST /api/views/slug-yang-pasti-tidak-ada '' ''

exit "$fail"
