# Backend Go — ekiportfolio

Bagian **backend** situs ini sekarang ditulis dengan **Go** (folder `backend/`).
Frontend tetap **Next.js**. Browser tetap memanggil `/api/...` seperti sebelumnya —
`next.config.ts` me-rewrite panggilan itu ke service Go bila `BACKEND_API_URL` di-set.
Route TypeScript lama di `src/app/api/**` **tidak dihapus** dan menjadi jalur fallback
(rollback cukup dengan mengosongkan `BACKEND_API_URL`).

> Satu-satunya endpoint yang tetap di Next.js adalah `/api/og` (render gambar PNG
> untuk Open Graph memakai `next/og` — itu ranah frontend, bukan logika backend).

## Kenapa Go di sini

- **Cepat & ringan**: satu binary statis (±11 MB hasil `go build`, image Docker
  ±21 MB), tanpa runtime/framework. Semua endpoint dibaca dari in-memory cache
  mengikuti TTL versi lama, dan panggilan upstream paralel dibatasi (Yahoo: 5
  bersamaan) supaya tidak kena rate-limit.
- **Zero dependency**: hanya Go standard library (`net/http`, `encoding/json`, …).
  Tidak ada paket eksternal yang perlu diunduh/diaudit/dirawat.
- **1:1 compatible**: bentuk JSON, status code, header (`Cache-Control`),
  TTL cache, dan rate-limit meniru persis implementasi TypeScript sebelumnya.
  Paritas dijaga script deterministik `backend/scripts/parity.py` di job CI
  `parity` (5 endpoint deterministik: posts, now-reading, profile, brilliant,
  views-404); endpoint upstream-dependent lain terverifikasi lewat unit test
  mock offline + smoke test status.

## Menjalankan secara lokal

Butuh Go ≥ 1.23. Terminal 1 — backend:

```bash
cd backend
go run ./cmd/server          # dengarkan :8080
# atau dari root repo:  go run ./backend/cmd/server
```

Backend otomatis membaca `../.env.local` (file env yang sama dengan Next.js),
jadi secret tidak perlu diexport manual.

Terminal 2 — frontend:

```bash
BACKEND_API_URL=http://localhost:8080 bun run dev   # http://localhost:3000
```

Tanpa `BACKEND_API_URL`, frontend memakai route TypeScript lama (perilaku lama).

Uji cepat:

```bash
curl http://localhost:8080/healthz
curl http://localhost:8080/api/posts
```

## Menguji

```bash
cd backend
go vet ./...                 # analisis statis
go test ./... -race -count=1 # semua test (unit + handler dengan mock upstream/Supabase)
go test ./internal/handlers/ -cover
```

Test ditulis dengan `net/http/httptest`: setiap upstream (GitHub, Spotify,
Yahoo, CoinGecko, FMP, WakaTime, Web3Forms, RSS Medium, …) dan Supabase
diganti server mock lokal, jadi test berjalan **offline** dan tidak menyentuh
data asli. Yang dites antara lain: validasi & rate-limit contact, increment
view + anti-inflasi, urutan `tech_stack` dari GitHub, perhitungan market,
agregasi WakaTime, dan bentuk respons error (array `[]` tidak pernah `null`).

Smoke test live (server harus jalan dulu):

```bash
BASE_URL=http://localhost:8080 bash scripts/smoke.sh
```

## Struktur folder (untuk yang baru belajar Go)

```
backend/
├── cmd/server/main.go            # titik masuk: load config, wiring, graceful shutdown
├── internal/
│   ├── config/                   # baca env (nama env sama dengan Next.js) + .env lokal
│   ├── handlers/                 # semua endpoint /api/*
│   │   ├── server.go             #   routing (Go 1.22 ServeMux), middleware, helper HTTP
│   │   ├── contact.go            #   POST /api/contact (Web3Forms)
│   │   ├── views.go              #   GET|POST /api/views/{slug}
│   │   ├── data.go               #   profile, projects, certificates, github
│   │   ├── market.go             #   Yahoo Finance, CoinGecko, FMP (AUM ETF)
│   │   └── widgets.go            #   spotify, wakatime, brilliant, devto, medium, dll
│   ├── supabase/                 # klien PostgREST tipis (REST v1 + RPC + api_cache)
│   ├── blog/                     # parser frontmatter MDX (content/blog/*.mdx)
│   ├── cache/                    # cache 2 lapis: memory + tabel api_cache (seperti lib/api-cache.ts)
│   └── ratelimit/                # fixed-window per IP (seperti lib/rate-limit.ts)
├── scripts/smoke.sh
├── Dockerfile                    # image production: binary statis + folder content/
└── .env.example
```

Konsep Go yang dipakai (ringkas): `net/http.ServeMux` dengan pola
`"GET /api/market/us"`, handler bertipe `func(w http.ResponseWriter, r *http.Request)`,
`context.Context` untuk timeout upstream, goroutine + `sync.WaitGroup` untuk
paralelisme terbatas, dan `encoding/json` untuk semua respons.

## Endpoint

| Path | Method | Sumber data | Cache |
|---|---|---|---|
| `/healthz`, `/api/health` | GET | — (liveness) | — |
| `/api/contact` | POST | Web3Forms (rate-limit 3/15 mnt per IP) | `no-store` |
| `/api/views/{slug}` | GET, POST | Supabase `post_views` + RPC (1/IP/slug/10 mnt) | `no-store` |
| `/api/profile` | GET | Supabase `profile`, fallback statis | 300 dtk |
| `/api/projects` **(baru)** | GET | Supabase `projects`, fallback GitHub | GitHub 900 dtk |
| `/api/projects/{slug}` **(baru)** | GET | sama seperti di atas | header `s-maxage=300` |
| `/api/certificates` **(baru)** | GET | Supabase `certificates`, fallback statis | Supabase 300 dtk |
| `/api/github` | GET | GitHub API repo terpilih | 900 dtk + `api_cache` |
| `/api/posts` | GET | `content/blog/*.mdx` | tanpa cache server (header `s-maxage=300`) |
| `/api/now-reading` | GET | `content/now-reading.json` (+cover Open Library) | tanpa cache server (header `s-maxage=3600`) |
| `/api/brilliant` | GET | env manual (validasi ketat), 503 bila tidak valid | `s-maxage=300` |
| `/api/devto` | GET | dev.to API, fallback mock | 1800 dtk |
| `/api/medium` | GET | RSS Medium (parser XML), fallback mock | 300 dtk |
| `/api/duolingo` | GET | Duolingo API, 500 `{error:true}` bila gagal | 3600 dtk |
| `/api/monkeytype` | GET | Monkeytype API | 1800 dtk |
| `/api/weather` | GET | wttr.in, 503 bila gagal | 1800 dtk |
| `/api/wakatime` | GET | WakaTime API, fallback mock | 900 dtk |
| `/api/spotify` | GET | Spotify (token refresh → now/recent) | 30 dtk, `no-store` |
| `/api/router-usage` | GET | OpenRouter Analytics (30 hari) | 1800 dtk |
| `/api/market/us` `/id` `/global` `/rates` `/forex` `/commodities` | GET | Yahoo Finance chart | 120 dtk |
| `/api/market/crypto` | GET | CoinGecko + Fear & Greed, 503 bila markets gagal | 60 dtk |
| `/api/market/etf` | GET | Yahoo + FMP (AUM), tanpa FMP key AUM = `null` | 120 dtk |

`/api/projects` dan `/api/certificates` adalah endpoint **baru** — sebelumnya
data ini dibaca langsung di Server Component Next.js (`lib/data.ts`). Sekarang
`lib/data.ts` mengambilnya dari Go bila `BACKEND_API_URL` terisi, dan jatuh ke
jalur lama bila Go mati.

## Environment variable

Namanya **sama** dengan yang sudah dipakai Next.js (satu secret untuk dua service).
Lihat `.env.example`. Yang khusus Go:

| Var | Default | Keterangan |
|---|---|---|
| `API_PORT` | `8080` | Port dengar (didahulukan atas `PORT`) |
| `CONTENT_DIR` | `content` / `../content` (auto) | Folder blog + now-reading |
| `SUPABASE_URL` | fallback `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase |
| `SUPABASE_ANON_KEY` | fallback `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Baca publik via PostgREST |
| `CORS_ALLOWED_ORIGINS` | kosong (mati) | Hanya perlu bila API dipanggil cross-origin langsung |
| `TRUSTED_PROXY_CIDRS` | kosong | CIDR proxy yang XFF-nya dihormati untuk rate-limit, mis. `172.16.0.0/12` (Docker) |

Tanpa Supabase backend tetap hidup penuh dengan fallback (projects dari GitHub,
sertifikat statis, views `configured:false`) — sama seperti versi TypeScript.

## Deploy (VPS, nanti)

`docker-compose.yml` sudah menyiapkan service `api`:

```bash
docker compose up -d --build     # web :3000 (+ rewrite ke api:8080 internal)
```

- Image `api` hanya mengekspos 8080 ke jaringan Docker internal (**tidak**
  dipublish ke internet/host). Semua trafik masuk lewat Next.js.
- `web` menerima `BACKEND_API_URL=http://api:8080` sebagai **build-arg**
  (rewrite Next.js dibake saat build) sekaligus env runtime (untuk `lib/data.ts`).
- Secret diisi dari env Coolify/VPS seperti sebelumnya; tidak ada secret baru.
- Healthcheck: `GET /healthz` pada service `api`.
- Deploy tanpa Docker juga bisa: binary hasil `go build` + folder `content/`
  + environment di atas, dijalankan di balik reverse proxy apa pun.

## Perbedaan yang disengaja dari versi TypeScript (perbaikan bug)

1. **Token GitHub mati (401)**: versi TS menyerah dan `tech_stack` kosong.
   Go mencoba sekali lagi tanpa auth (cache 15 menit menahan rate-limit).
2. **WakaTime tanggal kosong**: `best_day` untuk data kosong sekarang
   `"—"` yang benar (versi TS bisa melempar error pada `days[0]` kosong),
   dan tanggal diformat di UTC agar tidak bergeser hari karena timezone server.
3. **Medium**: parsing RSS memakai `encoding/xml` sungguhan, bukan regex
   rapuh atas string XML.
4. **`CONTENT_DIR` auto-detect**: menjalankan dari folder `backend/` maupun
   root repo sama-sama benar (bug awal versi Go ini: posts kosong).
5. **Spotify**: kunci JSON kini persis per cabang TS via `MarshalJSON`
   kustom (`albumArt` null eksplisit; `progress`/`duration` hanya saat playing).
6. **Market gagal total**: bila SEMUA quote satu endpoint gagal, Go membalas
   `500 {"error":true}` dan tidak men-cache hasilnya — versi TS membalas
   `200` berisi array kosong yang ikut ter-cache ISR 120 dtk.
7. **Rate-limit identitas**: Go memakai `net.ParseIP` ketat + model
   trusted-proxy (`TRUSTED_PROXY_CIDRS`, default kosong = XFF diabaikan).
   Tanpa proxy tepercaya, XFF **tidak** dihormati sama sekali (lebih aman,
   tetapi semua trafik di balik satu proxy NAT berbagi bucket bila CIDR
   proxy tidak dikonfigurasi). **Integritas XFF adalah tanggung jawab
   proxy terdepan**: ia wajib menimpa/menambah XFF dari IP peer asli.
   Jangan isi `127.0.0.1/32` lalu expose Next langsung (bare-metal tanpa
   proxy penimpa XFF) — XFF klien lolos ke Go dan rotasi header
   mem-bypass limit. Di Docker/Coolify, Traefik menjamin ini; di
   bare-metal, taruh Caddy/nginx penimpa XFF di depan Next.
8. **Dikenal belum setara (diterima sadar)**: subset parser YAML Go untuk
   format langka (BOM, folded scalar, escape di quote); panjang string
   dihitung rune (Go) vs unit UTF-16 (JS) pada batas validasi; override env
   `DUOLINGO_USERNAME`/`MONKEYTYPE_USERNAME`/`WEATHER_LOCATION` hanya di Go.
9. **Crypto global parsial**: bila satu field `global` CoinGecko hilang/null,
   Go membalas `200` dengan `global: null` dan bagian lain utuh (all-or-nothing
   per-field) — versi TS melempar `TypeError` dan membalas `503` total.
   Perilaku Go dipertahankan karena frontend memang menangani `global: null`.
10. **Trailing slash ganda**: `/api/posts//` di Go butuh dua hop redirect 308
    (`TrimSuffix` sekali) sebelum sampai; versi TS/Next melayani langsung.

Selain itu perilaku dipertahankan termasuk pesan error dan urutan validasi
contact (413 → 415 → rate-limit → parse → field), karena frontend bergantung padanya.

## Rollback

Set `BACKEND_API_URL` menjadi string kosong (env + build-arg pada service `web`)
lalu **rebuild + redeploy** — rewrite dibake saat build, restart saja tidak cukup.
Route `src/app/api/**` versi TypeScript langsung melayani lagi tanpa perubahan kode.
Route TS lama bisa dihapus permanen setelah Go terbukti stabil di production.
