# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183

# ---------- Stage 1: deps (Bun, frozen lockfile — sama persis dengan CI) ----------
FROM oven/bun:1.5.0-alpine@sha256:7e147893b5d516a55e86dddb9e2613c9ff255533f43d88ae870f5fc86e897645 AS deps

# sharp/unrs-resolver butuh build tool native saat install.
RUN apk add --no-cache libc6-compat python3 make g++

WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# ---------- Stage 2: builder (Bun untuk next build) ----------
FROM oven/bun:1.5.0-alpine@sha256:7e147893b5d516a55e86dddb9e2613c9ff255533f43d88ae870f5fc86e897645 AS builder

# nodejs hanya untuk script prebuild/gen-csp-hashes yang memanggil `node`
# secara eksplisit; next build sendiri dijalankan runtime Bun.
RUN apk add --no-cache libc6-compat python3 make g++ nodejs

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules

# Copy sisa source (node_modules & .next dari context dikecualikan .dockerignore).
COPY . .

# Backend Go: rewrite /api/* di next.config.ts dibake saat build,
# jadi URL backend HARUS menjadi build-arg (bukan hanya env runtime).
# Di docker-compose diisi http://api:8080 (DNS internal compose).
# Kosongkan (build-arg kosong) untuk mematikan backend Go — route TS lama melayani.
ARG BACKEND_API_URL=
ENV BACKEND_API_URL=$BACKEND_API_URL

# Revisi git untuk label OCI + versi cache service worker yang
# reprodusibel (script prebuild membaca env ini; tanpa itu fallback
# timestamp hanya untuk build lokal).
ARG VCS_REVISION=
ENV VCS_REVISION=$VCS_REVISION

# NEXT_PUBLIC_* juga dibake saat build (bundle klien & prerender) —
# wajib jadi build-arg, tidak cukup env runtime. Lihat COOLIFY_ENV.md.
ARG NEXT_PUBLIC_SITE_URL=
ARG NEXT_PUBLIC_SUPABASE_URL=
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=
ARG NEXT_PUBLIC_ETH_ADDRESS=
ARG NEXT_PUBLIC_KOFI_USERNAME=
ARG NEXT_PUBLIC_TRAKTEER_USERNAME=
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_ETH_ADDRESS=$NEXT_PUBLIC_ETH_ADDRESS \
    NEXT_PUBLIC_KOFI_USERNAME=$NEXT_PUBLIC_KOFI_USERNAME \
    NEXT_PUBLIC_TRAKTEER_USERNAME=$NEXT_PUBLIC_TRAKTEER_USERNAME

# prebuild (bump SW version) otomatis jalan sebelum `next build` via npm script.
RUN bun run build

# ---------- Stage 3: runner (runtime Bun) ----------
FROM oven/bun:1.5.0-alpine@sha256:7e147893b5d516a55e86dddb9e2613c9ff255533f43d88ae870f5fc86e897645 AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Provenance: revisi git yang dibuild ke image ini (diisi build-arg
# dari compose/CI; kosong pada build manual tanpa arg).
ARG VCS_REVISION=
LABEL org.opencontainers.image.revision=$VCS_REVISION

# Jalankan sebagai non-root.
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# Output standalone: server.js + node_modules hasil tracing Next.js.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
# content/ dibaca dari filesystem saat runtime (blog MDX, now-reading.json) —
# tidak ikut ter-trace sehingga disalin eksplisit.
COPY --from=builder --chown=nextjs:nodejs /app/content ./content

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-3000}/favicon.ico >/dev/null 2>&1 || exit 1

# Bun langsung menjalankan server standalone (SIGTERM sampai tanpa npm).
CMD ["bun", "server.js"]
