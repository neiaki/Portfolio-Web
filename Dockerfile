# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183

# ---------- Stage 1: deps (Bun, frozen lockfile — sama persis dengan CI) ----------
FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS deps

# sharp/unrs-resolver butuh build tool native saat install.
RUN apk add --no-cache libc6-compat python3 make g++

WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# ---------- Stage 2: prod-deps (hanya dependency runtime) ----------
FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS prod-deps

RUN apk add --no-cache libc6-compat python3 make g++

WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# ---------- Stage 3: builder (Node untuk next build) ----------
FROM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498 AS builder

RUN apk add --no-cache libc6-compat python3 make g++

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
RUN npm run build

# ---------- Stage 4: runner ----------
FROM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498 AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Jalankan sebagai non-root.
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# Hanya copy hasil build + file runtime yang dibutuhkan `next start`.
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/content ./content
COPY --from=builder --chown=nextjs:nodejs /app/next.config.ts ./next.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=prod-deps --chown=nextjs:nodejs /app/node_modules ./node_modules

USER nextjs

EXPOSE 3000

# Langsung ke binary next (bukan lewat npm) agar SIGTERM dari orchestrator
# sampai ke server tanpa perantara shell/npm.
CMD ["./node_modules/.bin/next", "start"]
