package handlers

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"

	"ekiportfolio/backend/internal/blog"
	"ekiportfolio/backend/internal/cache"
	"ekiportfolio/backend/internal/config"
	"ekiportfolio/backend/internal/ratelimit"
	"ekiportfolio/backend/internal/supabase"
)

// newTestServer membuat Server dengan dependensi in-memory.
// pemanggil boleh mengubah field cfg & base URL setelahnya sebelum request.
func newTestServer(t *testing.T, cfg config.Config) *Server {
	t.Helper()
	supa := supabase.New(cfg, nil)
	var persistent cache.PersistentStore
	if supa.AdminConfigured() {
		persistent = supa
	}
	limiter := ratelimit.New()
	t.Cleanup(limiter.Close)

	contentDir := cfg.ContentDir
	if contentDir == "" {
		contentDir = t.TempDir()
		cfg.ContentDir = contentDir
	}
	srv := New(cfg, supa, cache.New(persistent), limiter, blog.NewStore(filepath.Join(contentDir, "blog")))
	return srv
}

// do menjalankan satu request lewat mux lengkap (termasuk middleware).
func do(t *testing.T, srv *Server, method, path string, body []byte, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	var reader *bytes.Reader
	if body != nil {
		reader = bytes.NewReader(body)
	} else {
		reader = bytes.NewReader(nil)
	}
	req := httptest.NewRequest(method, path, reader)
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	srv.Mux().ServeHTTP(rec, req)
	return rec
}

func decodeJSON[T any](t *testing.T, rec *httptest.ResponseRecorder) T {
	t.Helper()
	var out T
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatalf("body bukan JSON valid: %v\nbody: %s", err, rec.Body.String())
	}
	return out
}

func writeFile(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

const samplePost = `---
title: "Artikel Uji"
description: "Untuk testing"
date: "2026-01-15"
tags: ["Go", "Test"]
published: true
---
Isi artikel untuk pengujian parser dan juga penghitung waktu baca.
`

const sampleDraft = `---
title: "Draft"
description: "Belum terbit"
date: "2026-02-01"
tags: []
published: false
---
Draft.
`

// ---------------------------------------------------------------------
// wrap-up wave-6: gzip panic paths, default no-store mux, neg-cache
// ---------------------------------------------------------------------

func brokenGzipWriter(rec *httptest.ResponseRecorder) (*statusRecorder, *gzipResponseWriter) {
	sr := &statusRecorder{ResponseWriter: rec, status: 200}
	return sr, &gzipResponseWriter{ResponseWriter: sr, gz: gzip.NewWriter(sr)}
}

// Panic SETELAH gzip ter-decide (≥500B terkirim): transport harus tetap
// valid — Discard menutup gzip dengan trailer, bukan memotong stream.
func TestGzipPanicSetelahDecideStreamTetapValid(t *testing.T) {
	rec := httptest.NewRecorder()
	_, gzw := brokenGzipWriter(rec)
	gzw.WriteHeader(200)
	if _, err := gzw.Write(bytes.Repeat([]byte("a"), 600)); err != nil {
		t.Fatal(err)
	}
	gzw.Discard() // jalur recover middleware
	if err := gzw.Close(); err != nil {
		t.Errorf("Close setelah Discard harus no-op, dapat %v", err)
	}
	gz, err := gzip.NewReader(bytes.NewReader(rec.Body.Bytes()))
	if err != nil {
		t.Fatalf("body bukan gzip valid: %v", err)
	}
	plain, err := io.ReadAll(gz)
	if err != nil {
		t.Fatalf("stream gzip terpotong (unexpected EOF): %v", err)
	}
	if len(plain) != 600 {
		t.Errorf("isi ter-decode harus 600B, dapat %dB", len(plain))
	}
}

// Panic SEBELUM decide (<500B masih di buffer): Discard membuang buffer
// sehingga recover dapat menulis 500 JSON yang bersih.
func TestGzipPanicSebelumDecide500Bersih(t *testing.T) {
	rec := httptest.NewRecorder()
	sr, gzw := brokenGzipWriter(rec)
	gzw.WriteHeader(200)
	_, _ = gzw.Write([]byte("buffer-panic"))
	gzw.Discard()
	writeBytes(sr, 500, []byte(`{"error":true}`), noStore)
	_ = gzw.Close() // deferred Close middleware tidak boleh me-flush sisa
	if rec.Code != 500 {
		t.Errorf("harus 500, dapat %d", rec.Code)
	}
	if got := rec.Body.String(); got != `{"error":true}` {
		t.Errorf("body harus persis 500 JSON tanpa sisa buffer, dapat %q", got)
	}
	if ce := rec.Header().Get("Content-Encoding"); ce != "" {
		t.Errorf("tidak boleh gzip, dapat %q", ce)
	}
}

// 404/405 default mux Go tidak memasang Cache-Control sendiri — middleware
// harus memberi no-store agar tidak heuristically cacheable.
func TestMuxDefault404Dan405NoStore(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	rec := do(t, srv, http.MethodGet, "/api/tidak-ada-xyz", nil, nil)
	if rec.Code != 404 {
		t.Fatalf("harus 404, dapat %d", rec.Code)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("404 mux harus no-store, dapat %q", cc)
	}
	rec = do(t, srv, http.MethodPost, "/api/spotify", nil, nil)
	if rec.Code != 405 {
		t.Fatalf("harus 405, dapat %d", rec.Code)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("405 mux harus no-store, dapat %q", cc)
	}
}

// writeJSON default: /healthz tanpa header eksplisit harus no-store.
func TestHealthzNoStore(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	rec := do(t, srv, http.MethodGet, "/healthz", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("healthz harus 200, dapat %d", rec.Code)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("healthz harus no-store, dapat %q", cc)
	}
}

// Error follower-cancel (ctx.Err() bare dari cache.Fetch) tidak boleh
// menandai neg-cache; error upstream yang membungkus timeout boleh.
func TestMarkNegPisahkanFollowerCancelDariUpstream(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	srv.markNeg("x:cancel", context.Canceled)
	if srv.negHit(context.Background(), "x:cancel") {
		t.Error("follower Canceled tidak boleh menandai neg-cache")
	}
	srv.markNeg("x:deadline", context.DeadlineExceeded)
	if srv.negHit(context.Background(), "x:deadline") {
		t.Error("follower DeadlineExceeded tidak boleh menandai neg-cache")
	}
	srv.markNeg("x:upstream", fmt.Errorf("GET http://up: context deadline exceeded"))
	if !srv.negHit(context.Background(), "x:upstream") {
		t.Error("error upstream harus menandai neg-cache")
	}
}

// Neg-cache widget: request kedua saat upstream mati tidak menembak
// upstream lagi (hit-count tetap 1), langsung menyajikan 502 yang
// sama — bukan artikel mock (mock url "#" membuat kartu tak bisa dibuka).
func TestNegCacheDevtoHitCount(t *testing.T) {
	var hits atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(500)
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{DevToUsername: "neiaaki"})
	srv.devToBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/devto", nil, nil)
	if rec.Code != 502 {
		t.Fatalf("upstream mati harus 502, dapat %d", rec.Code)
	}
	rec = do(t, srv, http.MethodGet, "/api/devto", nil, nil)
	if rec.Code != 502 {
		t.Fatalf("request kedua (neg-cache) harus 502, dapat %d", rec.Code)
	}
	if got := hits.Load(); got != 1 {
		t.Errorf("upstream harus hanya ditembak 1x selama neg-cache, dapat %dx", got)
	}
}

// Username tanpa artikel: dummy sementara (permintaan pemilik)
// bertautan hidup ke dev.to, bukan [] kosong.
func TestDevtoKosongMockSementara(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[]`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{DevToUsername: "neiaaki"})
	srv.devToBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/devto", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("upstream kosong harus 200, dapat %d", rec.Code)
	}
	arts := decodeJSON[[]map[string]any](t, rec)
	if len(arts) != 2 || arts[0]["url"] != "https://dev.to" {
		t.Errorf("upstream kosong harus dummy sementara bertautan hidup: %s", rec.Body.String())
	}
}

// Panic handler sungguhan menembus middleware (recover + gzip), bukan
// hanya panggilan Discard manual: setelah commit gzip, stream harus tetap
// valid secara transport walau status sudah 200.
func TestPanicHandlerLewatMiddlewareGzip(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	h := srv.middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
		_, _ = w.Write(make([]byte, 600))
		panic("simulasi panic handler")
	}))
	req := httptest.NewRequest(http.MethodGet, "/api/spotify", nil)
	req.Header.Set("Accept-Encoding", "gzip")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req) // recover harus menelan panic

	if rec.Code != 200 {
		t.Errorf("header sudah ter-commit sebelum panic: status harus 200, dapat %d", rec.Code)
	}
	gz, err := gzip.NewReader(bytes.NewReader(rec.Body.Bytes()))
	if err != nil {
		t.Fatalf("body bukan gzip valid: %v", err)
	}
	plain, err := io.ReadAll(gz)
	if err != nil {
		t.Fatalf("stream gzip terpotong: %v", err)
	}
	if len(plain) != 600 {
		t.Errorf("isi ter-decode harus 600B, dapat %dB", len(plain))
	}
}

// Panic SEBELUM 500B pertama: buffer dibuang recover, respons 500 bersih.
func TestPanicHandlerKecilLewatMiddleware500Bersih(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	h := srv.middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte("parsial-kecil"))
		panic("simulasi panic handler")
	}))
	req := httptest.NewRequest(http.MethodGet, "/api/spotify", nil)
	req.Header.Set("Accept-Encoding", "gzip")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != 500 || rec.Body.String() != `{"error":true}` {
		t.Errorf("harus 500 JSON bersih, dapat %d %q", rec.Code, rec.Body.String())
	}
}

// Redirect trailing-slash terjadi sebelum statusRecorder; header no-store
// harus dipasang manual di jalur awal middleware ini (regression test).
func TestRedirect308NoStore(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	rec := do(t, srv, http.MethodGet, "/api/posts//", nil, nil)
	if rec.Code != 308 {
		t.Fatalf("harus 308, dapat %d", rec.Code)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("308 harus no-store, dapat %q", cc)
	}
	if loc := rec.Header().Get("Location"); loc != "/api/posts/" {
		t.Errorf("Location harus /api/posts/, dapat %q", loc)
	}
}

// Preflight CORS yang diizinkan: 204 + no-store (jalur awal middleware).
func TestPreflightCORSNoStore(t *testing.T) {
	srv := newTestServer(t, config.Config{CORSAllowedOrigins: []string{"https://example.com"}})
	rec := do(t, srv, http.MethodOptions, "/api/spotify", nil, map[string]string{
		"Origin":                        "https://example.com",
		"Access-Control-Request-Method": "GET",
	})
	if rec.Code != 204 {
		t.Fatalf("preflight origin terkonfigurasi harus 204, dapat %d", rec.Code)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("preflight 204 harus no-store, dapat %q", cc)
	}
	if acao := rec.Header().Get("Access-Control-Allow-Origin"); acao != "https://example.com" {
		t.Errorf("ACAO harus echo origin terkonfigurasi, dapat %q", acao)
	}
}
