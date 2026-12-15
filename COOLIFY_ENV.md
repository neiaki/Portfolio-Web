# Coolify Environment Variables

Panduan env untuk resource **Docker Compose** di Coolify.
Isi semua di **Coolify UI → Environment / Secrets** (jangan hardcode di `docker-compose.yml`).

## Cara isi di Coolify
1. Buka project → Resource → tab **Environment**.
2. Add variable satu per satu (atau paste sebagai `.env` block).
3. Centang **"Is Build Variable"** untuk semua `NEXT_PUBLIC_*` (dibake saat `next build`) dan `BACKEND_API_URL` bila di-override. Variabel lain cukup runtime.
4. Secret sensitif (service role) → centang **"Secret" / masked**.

## Variables

| Key | Wajib | Keterangan | Contoh / Sumber |
|-----|-------|-----------|-----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | URL project Supabase | `https://nkhyfwjjwiouatbweafh.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Publishable key (client-safe) | `sb_publishable_...` (dari Supabase Settings → API) |
| `SUPABASE_SERVICE_ROLE_KEY` | ⚠️ | Tulis `api_cache`. **Regenerate dulu** (pernah bocor). Server-only. | Supabase Settings → API → `service_role` |
| `NEXT_PUBLIC_SITE_URL` | ✅ | Canonical URL produksi | `https://domain-anda.com` |
| `FMP_API_KEY` | ✅ | AUM ETF (top 10) | dashboard.fmpcloud.io |
| `WEB3FORMS_ACCESS_KEY` | ✅ | Form kontak | web3forms.com |
| `SPOTIFY_CLIENT_ID` | ⚠️ | Widget Spotify (opsional) | Spotify Dev Dashboard |
| `SPOTIFY_CLIENT_SECRET` | ⚠️ | Spotify (opsional) | Spotify Dev Dashboard |
| `SPOTIFY_REFRESH_TOKEN` | ⚠️ | Spotify (opsional) | generate via OAuth |
| `WAKATIME_API_KEY` | ⚠️ | Widget WakaTime (opsional) | wakatime.com → settings → API key |
| `GITHUB_TOKEN` | ⚠️ | Fallback data proyek (read-only) | github.com → settings → tokens |
| `BRILLIANT_STREAK` | ⚠️ | Streak Brilliant (manual) | Angka, mis. `42` |
| `BRILLIANT_TOTAL_XP` | ⚠️ | Total XP Brilliant (manual) | Angka, mis. `12500` |
| `BRILLIANT_LESSONS_COMPLETED` | ⚠️ | Lesson Brilliant selesai (manual) | Angka, mis. `87` |
| `BRILLIANT_COURSES_JSON` | ⚠️ | Progres kursus Brilliant (manual) | `[{"title":"Computer Science","progress":65}]` |
| `MEDIUM_USERNAME` | ⚠️ | Default `nateeki` | — |
| `DEVTO_USERNAME` | ⚠️ | Default `nateeki` | — |
| `OPENROUTER_MANAGEMENT_KEY` | ⚠️ | Widget router usage (`/api/router-usage`) — dipakai service `api` (Go) | openrouter.ai → Management keys |
| `NEXT_PUBLIC_ETH_ADDRESS` | ⚠️ | Tip ETH (opsional) | — |
| `NEXT_PUBLIC_KOFI_USERNAME` | ⚠️ | Ko-fi (opsional) | — |
| `NEXT_PUBLIC_TRAKTEER_USERNAME` | ⚠️ | Trakteer (opsional) | — |

## Backend Go (service `api`)

`docker-compose.yml` kini punya dua service: `web` (Next.js — satu-satunya yang
terhubung ke domain/proxy Coolify, tanpa publish port ke host) dan `api` (Go,
port 8080 hanya di jaringan internal Docker).
Tidak ada variable baru yang wajib diisi di Coolify UI:

- `BACKEND_API_URL` di compose memakai interpolasi `${BACKEND_API_URL-http://api:8080}`
  untuk service `web` — sebagai build-arg (rewrite `/api/*` dibake saat `next build`)
  dan env runtime (fetch `lib/data.ts`). Default-nya `http://api:8080`; isi di UI
  hanya bila ingin override/rollback. Semua `NEXT_PUBLIC_*` di tabel atas WAJIB
  dicentang **Is Build Variable** (dibake saat build oleh Dockerfile).
- Secret dibagi: env server-only dipakai service `api`; `web` menerima subset
  yang sama untuk jalur fallback TS + trio `NEXT_PUBLIC_*` donasi (runtime & build).
- Domain Coolify diarahkan ke port **3000** service `web` (service ini hanya
  `expose`, tidak publish port ke host — akses lewat HTTPS proxy Coolify).
- Rollback ke backend TypeScript lama: set `BACKEND_API_URL` menjadi **string
  kosong** di UI Coolify, lalu **rebuild + redeploy** service `web` (rewrite
  dibake saat build — restart saja tidak cukup). Tanpa perubahan kode.
  Catatan: `web` memakai `depends_on: service_started` ke `api` (bukan
  healthy) — bila `api` crash/mati, web tetap start dan halaman melapor
  jujur lewat fallback; tidak perlu melonggarkan depends_on saat rollback.
- `VCS_REVISION` (opsional, build-arg `api`): isi dengan commit SHA yang
  dideploy — tercatat di log startup Go (`rev=...`) sebagai provenance image.
- Panduan lengkap: `backend/README.md`.
- `TRUSTED_PROXY_CIDRS` (opsional, default compose `172.16.0.0/12`): CIDR proxy
  yang header `X-Forwarded-For`-nya dihormati rate-limit — dipakai Go (`api`)
  dan jalur fallback TypeScript (`web`, model trusted-proxy yang sama).
  Kosongkan hanya bila request publik langsung menyentuh kedua service
  (Go lalu mengabaikan XFF sepenuhnya; TS fallback kembali ke heuristik
  entri XFF terakhir).
  ⚠️ **Integritas XFF wajib dijaga proxy depan.** Perlindungan rate-limit
  hanya benar bila proxy terdepan *menimpa/menambah* XFF dengan IP peer
  asli — Traefik di Coolify melakukan ini. Di bare-metal, **jangan** pernah
  expose server Next langsung ke internet sambil mengisi
  `TRUSTED_PROXY_CIDRS=127.0.0.1/32`: Next meneruskan XFF klien apa adanya
  ke Go, sehingga rotasi header mem-bypass limit kontak. Bare-metal wajib
  di belakang reverse proxy yang menimpa XFF (Caddy: `header_up X-Forwarded-For {remote}`;
  nginx: `proxy_set_header X-Forwarded-For $remote_addr;`), barulah
  `127.0.0.1/32` aman dipakai.
- **Kebutuhan VPS minimum:** build mengeksekusi `next build` di mesin yang sama —
  siapkan **RAM 2 GB bebas (disarankan 4 GB) + swap 2 GB**, disk ±5 GB bebas
  (image web ±210MB standalone + cache build). Limit runtime di compose: web 1G, api 256M
  (belum termasuk Coolify/Traefik di host yang sama).

## Catatan
- `NEXT_PUBLIC_*` dieskspos ke browser → aman untuk key publik (anon/publishable).
- `SUPABASE_SERVICE_ROLE_KEY` **bypass RLS** → jangan prefix `NEXT_PUBLIC_`, jangan commit.
- Tanpa `SUPABASE_SERVICE_ROLE_KEY`, fitur `api_cache` skip tapi app tetap jalan.
- Tanpa `FMP_API_KEY`, tab ETF tetap jalan tapi kolom AUM kosong.
- Tanpa `GITHUB_TOKEN`, proyek fallback ke `src/data` (jika ada).
