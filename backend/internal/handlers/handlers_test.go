package handlers

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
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
