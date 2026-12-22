# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183
# Backend Go — build context adalah ROOT repo (butuh folder content/).
#   docker build -f backend/Dockerfile -t ekiportfolio-api .
#
# Hasil akhir: satu binary statis kecil di image Alpine ramping,
# jalan sebagai non-root. Tidak ada dependency runtime selain binary itu.

# ---------- Stage 1: builder ----------
FROM golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS builder

WORKDIR /src/backend
COPY backend/ ./

# CGO_ENABLED=0 → binary statis penuh, tidak butuh glibc di runtime.
# -trimpath + -s -w → ukuran lebih kecil & tidak membocorkan path build.
ARG VCS_REVISION=""
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w -X main.vcsRevision=${VCS_REVISION}" -o /out/api ./cmd/server

# ---------- Stage 2: runner ----------
FROM alpine:3.22@sha256:49340b346798875b5592e5d420241f2f9cfba5f47e62ebb1446a1b34734e898f

WORKDIR /app

ARG VCS_REVISION=
LABEL org.opencontainers.image.revision=$VCS_REVISION

# Folder content (blog MDX + now-reading.json) dibaca backend saat runtime.
COPY content ./content
COPY --from=builder /out/api ./api

RUN addgroup --system --gid 1001 app \
  && adduser --system --uid 1001 appuser \
  && chown -R appuser:app /app
USER appuser

ENV PORT=8080
ENV CONTENT_DIR=/app/content
EXPOSE 8080

# wget tersedia di Alpine (busybox) — dipakai healthcheck Docker/Coolify.
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${API_PORT:-${PORT:-8080}}/healthz || exit 1

CMD ["./api"]
