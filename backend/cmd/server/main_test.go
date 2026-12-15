package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"ekiportfolio/backend/internal/blog"
	"ekiportfolio/backend/internal/cache"
	"ekiportfolio/backend/internal/config"
	"ekiportfolio/backend/internal/handlers"
	"ekiportfolio/backend/internal/ratelimit"
	"ekiportfolio/backend/internal/supabase"
)

// Wiring utama (konstruksi yang sama seperti main) bisa melayani
// /healthz dan /api/posts — menutup jalur cmd/server yang sebelumnya
// tanpa test sama sekali.
func TestWiringServerHealthzDanPosts(t *testing.T) {
	root := t.TempDir()
	blogDir := filepath.Join(root, "blog")
	if err := os.MkdirAll(blogDir, 0o755); err != nil {
		t.Fatal(err)
	}
	post := "---\ntitle: \"Uji\"\ndate: \"2026-01-01\"\npublished: true\n---\nisi uji\n"
	if err := os.WriteFile(filepath.Join(blogDir, "uji.mdx"), []byte(post), 0o644); err != nil {
		t.Fatal(err)
	}

	cfg := config.Config{ContentDir: root}
	supa := supabase.New(cfg, &http.Client{Timeout: 5 * time.Second})
	c := cache.New(nil)
	limiter := ratelimit.NewWithTrusted(cfg.TrustedProxyCIDRs)
	defer limiter.Close()
	srv := handlers.New(cfg, supa, c, limiter, blog.NewStore(blogDir))

	for _, path := range []string{"/healthz", "/api/posts"} {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, path, nil)
		srv.Mux().ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s harus 200, dapat %d %s", path, rec.Code, rec.Body.String())
		}
	}
}
