<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# ekiportfolio — Portfolio Web v2

Personal portfolio site — bilingual, Supabase-backed, Catppuccin-themed.
Built with **Next.js 16.2.11**, React 19, Tailwind v4, shadcn/ui, MDX blog, Bun.
Backend API dalam **Go** (stdlib, zero dependency) di `backend/` — detail: [`backend/README.md`](backend/README.md).
Branch default: **`master`** (bukan `main`). `CLAUDE.md` hanya berisi `@AGENTS.md`.

## Commands

```sh
bun run dev                # dev server :3000
bun run build              # prebuild (bump SW version) + next build + gen-csp-hashes
bun run start              # production server
bun run typecheck          # tsc --noEmit
bun run test               # Vitest — 145 test ter-commit di 18 file tests/*.test.*
bunx vitest run tests/rate-limit.test.ts   # satu file test
cd backend && go vet ./... && go test ./... -race
BASE_URL=http://localhost:8080 bash backend/scripts/smoke.sh   # smoke live backend Go
```

- Belum ada script lint.
- Push yang mengubah `.github/workflows/*` ditolak token OAuth `gh` tanpa scope `workflow` (`repo` saja tidak cukup) — push via SSH sekali jalan: `git push git@github.com:neiaki/Portfolio-Web.git master:master`, atau perbaiki sekali dengan `gh auth refresh -s workflow`.
- Urutan bukti sebelum selesai: `typecheck` → `test` → `go vet`/`go test -race` → `build` (build ikut memverifikasi CSP hash + prerender).
- CI (`.github/workflows/ci.yml`, trigger push `master` + PR): job `verify` (typecheck, test coverage, build, cek duplikat bundle, smoke Docker web/api), job `backend` (`go vet`, `go test -race`, build image api + validasi compose + smoke), job `parity` (paritas Go vs TS).
- **Validasi compose di env bersih wajib dummy untuk SEMUA var `${VAR:?…}`**: `POSTGRES_PASSWORD`, `POSTGRES_AUTHENTICATOR_PASSWORD`, `POSTGREST_JWT_SECRET` (≥32 karakter), `PGADMIN_DEFAULT_EMAIL`, `PGADMIN_DEFAULT_PASSWORD`, plus `NEXT_PUBLIC_SUPABASE_URL/ANON_KEY`, `FMP_API_KEY`, `WEB3FORMS_ACCESS_KEY` — tanpa itu `docker compose config` exit ≠ 0 (CI sudah menyediakannya; shell dev lokal tertolong `.env.local`).
- Tanpa `BACKEND_API_URL`: `cd backend && go run ./cmd/server` (auto-baca `../.env.local`), lalu `BACKEND_API_URL=http://localhost:8080 bun run dev`.

## Architecture

### Routing & i18n
- **App Router** locale prefix `as-needed`: `/` redirect ke `/en`; `/id` = Indonesia, selain itu English.
- `next-intl` v4: messages di `messages/{locale}.json`. Import helper navigasi dari `@/i18n/navigation`, bukan langsung dari next-intl.
- Client i18n custom (`@/lib/i18n-client`, `useTranslations`/`useLocale`) dipakai komponen client; komponen server pakai `getTranslations({ locale })` dari `next-intl/server` + prop `locale` (pola `about-section.tsx`/`education-section.tsx`).

### Middleware = `src/proxy.ts` (bukan `middleware.ts`)
- Menangani locale `next-intl` SEKALIGUS CSP nonce per-request: `script-src 'self' 'nonce-…' 'strict-dynamic'`, `'unsafe-eval'` hanya dev. Nonce dibaca layout via header `x-nonce` (`headers().get("x-nonce")`).
- Route statis (prefix di `STATIC_PREFIXES`, mis. `/blog`, `/books`, `/tools`) memakai CSP hash dari `public/csp-hashes.json` + cache CDN 1 tahun; route lain nonce + no-cache. Matcher mengecualikan `api`, `_next`, `_vercel`, dan ekstensi file statis — route `/api` dapat CSP ketat dari `headers()` di `next.config.ts`, bukan dari proxy.
- **Gotcha CSP/gambar**: external image/service baru WAJIB didaftarkan di KEDUA tempat: `images.remotePatterns` (`next.config.ts`) DAN `img-src` (`buildCSP` di `proxy.ts`). Salah satu saja → gambar/CSP putus diam-diam.

### Source layout (ringkas)
```
src/app/[locale]/  — halaman bilingual (home, blog, project, books, cv, …)
src/app/api/       — route TS lama (jalur rollback; lihat Backend Go)
src/components/    — ui/ (shadcn), layout/, home/, blog/, widgets/, project/, books/
src/lib/           — blog, data, github, api-cache, rate-limit, market, supabase/, mdx
src/i18n/          — routing + navigation + request next-intl
backend/           — Go: cmd/server + internal/{handlers,cache,ratelimit,supabase,blog,config}
supabase/migrations/ + seed_*.sql
```

### Backend Go (`backend/`)
- Browser → Next.js (`next.config.ts` rewrites `beforeFiles`) → Go `:8080`, **hanya bila `BACKEND_API_URL` terisi**; kosongkan env → route TS `src/app/api/**` melayani. Rewrite **dibake saat build**: ganti env wajib REBUILD web, restart tidak cukup.
- `/api/og` SENGAJA tetap di Next.js (render `next/og`), tidak pernah di-rewrite.
- Endpoint Go meniru 1:1 versi TS (shape, status, header, TTL). Eksklusif Go: `GET /api/projects`, `GET /api/projects/{slug}`, `GET /api/certificates` (dipakai `lib/data.ts` bila `BACKEND_API_URL` terisi).
- **Rollback backend** (`BACKEND_API_URL=""` + rebuild): pasang kembali secret fallback TS ke environment service `web` di `docker-compose.yml` — pada mode normal secret itu hanya dikirim ke service `api` (runbook lengkap di header compose).
- `/api/projects/{slug}` memvalidasi slug `^[a-z0-9-]{1,100}$` sebelum query (slug proyek memang selalu hasil `slugifyRepo`).
- Hapus route TS lama hanya setelah Go stabil di production.

### Data flow
- **Supabase opsional**: `NEXT_PUBLIC_SUPABASE_URL` + `ANON_KEY` terisi → projects/certificates dari DB; kosong → GitHub API (cache 15 mnt) + fallback statis `@/data/certificates`. Dengan backend Go, `lib/data.ts` fetch langsung ke Go dulu.
- Cache ganda `lib/api-cache.ts`: `Map` in-memory + tabel `api_cache` (tulis butuh `SUPABASE_SERVICE_ROLE_KEY`, hanya lewat client server-only `lib/supabase/admin.ts`).
- Rate limit in-memory (`lib/rate-limit.ts`, cermin `backend/internal/ratelimit`): fixed window per key (IP dari trusted-proxy walk; tanpa CIDR tepercaya header XFF diabaikan → bucket `unknown`), purge tiap 5 mnt, kapas 10.000 entri dengan evict yang paling cepat kedaluwarsa. Verifikasi formalnya terpisah di `tests/rate-limit-formal.test.ts`.
- Tiga client Supabase: `client.ts` (browser, anon+RLS), `server.ts` (server, anon via cookie), `admin.ts` (server-only, service_role bypass RLS). Baca publik di server component lebih baik pakai pola anon tanpa cookie seperti `lib/data.ts`.

### MDX Blog
- Post di `content/blog/*.mdx` (gray-matter frontmatter: `title`, `description`, `date`, `tags`, `published`). `lib/blog.ts`: `getAllPosts()`, `getPostBySlug()`; read-time otomatis 200 kata/mnt. MDX dikompilasi runtime via `compileMDX` (`lib/mdx.tsx`, `@mdx-js/mdx`).
- View counter: `/api/views/[slug]` → RPC `increment_post_views(text)` (service_role only, slug divalidasi di dalam fungsi).

### Supabase migrations (jalankan berurutan via SQL Editor)
1. `001_initial_schema.sql` — profile, projects, certificates, api_cache + RLS
2. `002_certificates_storage.sql` — credential_id, bucket + policies certificates
3. `003_post_views.sql` — post_views + RPC increment
4. `004_security_hardening.sql` — revoke anon RPC, hapus write policy certificates, api_cache server-only
5. `005_router_usage.sql` — tabel router usage
6. `006_project_description_en.sql` — kolom deskripsi EN
7. `007_project_bucket_hardening.sql` — hapus write policy `authenticated` bucket projects (seed lama WAJIB dijalankan ulang hanya setelah 007)

Bucket storage: `certificates` + `projects` (10MB; PDF/JPEG/PNG/WebP).

## App quirks & gotchas

- **`bun run build` mengotori working tree**: `prebuild` menulis ulang file ter-track `public/sw.js` (versi cache SW dari `VCS_REVISION`/`GITHUB_SHA`, fallback timestamp lokal) dan `scripts/gen-csp-hashes.mjs` menulis `public/csp-hashes.json` (gitignored, wajib dari build yang sama dengan HTML-nya; script gagal exit 1 bila nol HTML). Setelah build lokal: `git checkout -- public/sw.js`.
- `package.json`: `overrides` pin `postcss`, `js-yaml`, `sharp`; `ignoreScripts`+`trustedDependencies` memuat `sharp`/`unrs-resolver`.
- Tema: dark default (class `dark` di `<html>`), toggle manual `src/lib/theme.tsx` + localStorage — **bukan** `next-themes` (sudah dihapus dari dependensi; jangan tambahkan lagi tanpa alasan).
- `framer-motion` tidak dipakai (MotionProvider yatim sudah dihapus); animasi section = `FadeSection` IO/CSS di `page-transition.tsx` dengan fallback no-JS di `<head>` layout. Konten presentasional diprioritaskan RSC agar ada di HTML awal (pola blog lokal + Education); widget interaktif tetap lazy (`src/components/home/lazy-widgets.tsx`, `dynamic(ssr:false)` + gate viewport).
- Vim `j`/`k` scrolling global di `<VimKeys>` dalam `Providers`. Icon SVG di `/icon.svg`. RSS `/feed.xml` dari `src/app/feed.xml/route.ts`. OG image per route (`opengraph-image.tsx`); default di `src/app/opengraph-image/route.tsx`.
- Dev lokal: `.env.local` (gitignored); template lengkap di `.env.example` (root) dan `backend/.env.example`. Deploy VPS/Coolify: semua secret di UI Coolify — jangan hardcode di kode/compose/Dockerfile. Panduan env deploy: `COOLIFY_ENV.md`.

## Docker & deploy

- `Dockerfile` (web, standalone, digest-pinned, non-root, healthcheck) + `backend/Dockerfile` (binary Go statis, root context karena butuh `content/`, non-root, healthcheck `/healthz`).
- `docker-compose.yml`: service `db`, `postgrest`, `postgrest-proxy`, `web`, `api`, `studio` (profile) — semua healthcheck + memory limit + log rotation; hanya `studio` yang publish port (loopback). `BACKEND_API_URL=http://api:8080` di service `web` adalah build-arg sekaligus env runtime.
- `.dockerignore` mengecualikan `.env*`, `.git`, `tests/`, markdown.

## Icons & styling

- shadcn/ui base-nova, lucide-react, primitif `@base-ui/react`. `components.json` di root — alias `@/components`, `@/lib`, `@/hooks`, `@/components/ui`.
- `cn()` dari `tailwind-merge` + `clsx` (`lib/utils.ts`). Tailwind v4 via `@tailwindcss/postcss` (bukan `tailwind.config.ts`); animasi via `tw-animate-css` (import di `globals.css`).
- Komentar kode dalam Bahasa Indonesia, menjelaskan "kenapa".

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
