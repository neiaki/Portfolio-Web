# ekiportfolio

Portfolio pribadi — bilingual (EN/ID), tema Catppuccin, data dari Supabase,
dengan widget aktivitas real-time (GitHub, Spotify, coding stats, market, dll).

**Stack:** Next.js 16 (frontend) · Go (backend API) · Supabase (PostgreSQL) ·
Tailwind CSS v4 · shadcn/ui · Bun.

## Arsitektur singkat

```
Browser → Next.js (:3000) ──rewrite /api/*──► Go (:8080) ──► Supabase & API eksternal
              │  /api/og tetap di Next (render gambar edge)
              └── Server Component mengambil projects/certificates dari Go
```

- Frontend tetap Next.js; **backend API ditulis dalam Go** (folder [`backend/`](backend/README.md),
  hanya standard library, tanpa dependency eksternal).
- Bila `BACKEND_API_URL` terisi, `next.config.ts` me-rewrite `/api/*` ke Go.
  Bila kosong, route TypeScript lama di `src/app/api/**` yang melayani (rollback).
- Panduan lengkap backend (endpoint, env, pengujian, deploy): [`backend/README.md`](backend/README.md).
- Konvensi & catatan proyek untuk agen/pengembang: [`AGENTS.md`](AGENTS.md).

## Menjalankan lokal

```bash
# 1) Backend Go — terminal pertama (membaca ../.env.local otomatis)
cd backend && go run ./cmd/server        # :8080

# 2) Frontend — terminal kedua
BACKEND_API_URL=http://localhost:8080 bun run dev   # :3000
```

Tanpa `BACKEND_API_URL`, frontend langsung memakai route TypeScript lama.

## Perintah

| Perintah | Keterangan |
|---|---|
| `bun run dev` | Dev server Next.js di `:3000` |
| `bun run build` | Production build (rewrite ke Go dibake saat build bila `BACKEND_API_URL` diisi) |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run test` | Test frontend Vitest (26 test, 7 file) |
| `cd backend && go test ./... -race` | Test backend Go (mock upstream, offline) |
| `BASE_URL=http://localhost:8080 bash backend/scripts/smoke.sh` | Smoke test live backend |

## Konfigurasi

Salin `.env.example` menjadi `.env.local` dan isi nilainya (Supabase, Spotify,
WakaTime, GitHub, Web3Forms, FMP, OpenRouter, Brilliant). Nama env var dipakai
bersama oleh Next.js dan backend Go — satu set secret untuk dua service.
Detail di [`backend/.env.example`](backend/.env.example) dan [`COOLIFY_ENV.md`](COOLIFY_ENV.md).

## Deploy

`docker-compose.yml` menyiapkan dua service: `web` (Next.js, satu-satunya yang
dipublish) dan `api` (Go, hanya di jaringan internal Docker).
Lihat bagian *Deploy (VPS)* di [`backend/README.md`](backend/README.md) dan
[`COOLIFY_ENV.md`](COOLIFY_ENV.md).

## Konten

- Artikel blog: `content/blog/*.mdx`
- Buku yang sedang dibaca: `content/now-reading.json`
- Terjemahan: `messages/en.json`, `messages/id.json`
- Migrasi database: `supabase/migrations/`
