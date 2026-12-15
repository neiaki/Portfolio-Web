package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"ekiportfolio/backend/internal/config"
)

// ---------------------------------------------------------------------
// profile
// ---------------------------------------------------------------------

func TestProfileFallbackTanpaSupabase(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	rec := do(t, srv, http.MethodGet, "/api/profile", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("status %d", rec.Code)
	}
	got := decodeJSON[map[string]any](t, rec)
	if got["configured"] != false || got["username"] != "neki" || got["avatar_url"] != nil {
		t.Errorf("fallback profile salah: %v", got)
	}
}

func TestProfileDariSupabase(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/rest/v1/profile" {
			http.NotFound(w, r)
			return
		}
		if r.Header.Get("apikey") != "anon" {
			http.Error(w, "key salah", 401)
			return
		}
		_, _ = w.Write([]byte(`[{"id":"1","full_name":"Nama Asli","username":"neki","avatar_url":"https://img/x.png"}]`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{SupabaseURL: mock.URL, SupabaseAnonKey: "anon"})
	rec := do(t, srv, http.MethodGet, "/api/profile", nil, nil)
	got := decodeJSON[map[string]any](t, rec)
	if got["configured"] != true || got["full_name"] != "Nama Asli" {
		t.Errorf("profile supabase salah: %v", got)
	}
}

// ---------------------------------------------------------------------
// github fallback projects
// ---------------------------------------------------------------------

func githubMock(t *testing.T) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.HasSuffix(r.URL.Path, "/languages"):
			// Urutan kunci sengaja "tidak alfabetis" untuk membuktikan
			// urutan JSON dipertahankan (Object.keys di TS).
			_, _ = w.Write([]byte(`{"TypeScript":100,"Go":50,"Python":10,"CSS":5,"HTML":2,"Rust":1}`))
		case strings.Contains(r.URL.Path, "SISTEM-INFORMASI-MANAJEMEN"):
			_, _ = w.Write([]byte(`{"id":42,"description":null,"homepage":"","html_url":"https://github.com/NeiaKI/SISTEM-INFORMASI-MANAJEMEN","created_at":"2024-01-02T03:04:05Z"}`))
		case strings.Contains(r.URL.Path, "inventaris-lab"):
			_, _ = w.Write([]byte(`{"id":7,"description":"dari github","homepage":"https://example.com","html_url":"https://github.com/NeiaKI/inventaris-lab","created_at":"2024-02-03T00:00:00Z"}`))
		default: // portofolio-3d-asset
			_, _ = w.Write([]byte(`{"id":9,"description":"3d","homepage":null,"html_url":"https://github.com/NeiaKI/portofolio-3d-asset","created_at":"2024-03-04T00:00:00Z"}`))
		}
	}))
}

func TestGithubProjectsFallbackMapping(t *testing.T) {
	mock := githubMock(t)
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.githubAPIBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/github", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("status %d body=%s", rec.Code, rec.Body.String())
	}
	projects := decodeJSON[[]Project](t, rec)
	if len(projects) != 3 {
		t.Fatalf("harus 3 project, dapat %d", len(projects))
	}
	// Repo pertama: title & thumbnail dari config, id dari GitHub.
	p0 := projects[0]
	if p0.Title != "AcadTrack" || p0.Slug != "sistem-informasi-manajemen" || p0.ID != "42" {
		t.Errorf("project[0] salah: %+v", p0)
	}
	if p0.ThumbnailURL == nil || *p0.ThumbnailURL != "/images/projects/sistem-informasi-manajemen.png" {
		t.Errorf("thumbnail[0] salah: %v", p0.ThumbnailURL)
	}
	// tech_stack: 5 pertama, urutan JSON asli.
	if len(p0.TechStack) != 5 || p0.TechStack[0] != "TypeScript" || p0.TechStack[1] != "Go" {
		t.Errorf("tech_stack[0] salah: %v", p0.TechStack)
	}
	if len(p0.Screenshots) != 0 {
		t.Errorf("screenshots harus [] bukan null: %v", p0.Screenshots)
	}
	// Repo kedua: judul diturunkan dari nama repo.
	if projects[1].Title != "Inventaris Lab" {
		t.Errorf("judul turunan salah: %q", projects[1].Title)
	}
}

func TestGithubProjectsTokenMatiRetryTanpaAuth(t *testing.T) {
	// GitHub menolak request ber-token dengan 401, menerima tanpa token.
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.Header.Get("Authorization"), "Bearer") {
			w.WriteHeader(401)
			_, _ = w.Write([]byte(`{"message":"Bad credentials"}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		if strings.HasSuffix(r.URL.Path, "/languages") {
			_, _ = w.Write([]byte(`{"Go":10}`))
			return
		}
		_, _ = w.Write([]byte(`{"id":1,"description":"d","homepage":null,"created_at":"2024-01-01T00:00:00Z"}`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{GitHubToken: "token-sudah-mati"})
	srv.githubAPIBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/github", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("status %d body=%s", rec.Code, rec.Body.String())
	}
	projects := decodeJSON[[]Project](t, rec)
	if len(projects) != 3 || len(projects[0].TechStack) != 1 || projects[0].TechStack[0] != "Go" {
		t.Errorf("retry tanpa auth harus mengisi tech_stack: %+v", projects)
	}
}

func TestGithubProjectsUpstreamMati500(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	srv.githubAPIBase = "http://127.0.0.1:1" // port mati → error transport

	rec := do(t, srv, http.MethodGet, "/api/github", nil, nil)
	if rec.Code != 500 || strings.TrimSpace(rec.Body.String()) != "[]" {
		t.Errorf("harus 500 [], dapat %d %s", rec.Code, rec.Body.String())
	}
}

func TestThumbnailFallbackLogika(t *testing.T) {
	// Tanpa website → OpenGraph GitHub.
	got := thumbnailFor(repoConfig{name: "repo-x"}, "")
	if !strings.Contains(got, "opengraph.githubassets.com/1/NeiaKI/repo-x") {
		t.Errorf("thumbnail OG salah: %s", got)
	}
	// Dengan website → thum.io.
	got = thumbnailFor(repoConfig{name: "repo-x"}, "https://ex.com/")
	if !strings.Contains(got, "image.thum.io") || !strings.Contains(got, "https://ex.com/") {
		t.Errorf("thumbnail thum.io salah: %s", got)
	}
}

func TestProjectsSupabaseDidahulukanDanSlug(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/rest/v1/projects") {
			// Hormati filter slug=eq.<slug> seperti PostgREST asli,
			// supaya handler tidak "selalu ketemu" di test.
			if slugQ := r.URL.Query().Get("slug"); slugQ != "" && slugQ != "eq.supa-proj" {
				_, _ = w.Write([]byte(`[]`))
				return
			}
			_, _ = w.Write([]byte(`[{"id":"u1","slug":"supa-proj","title":"Dari Supabase"}]`))
			return
		}
		http.NotFound(w, r)
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{SupabaseURL: mock.URL, SupabaseAnonKey: "anon"})
	srv.githubAPIBase = "http://127.0.0.1:1" // harus tidak terpakai

	rec := do(t, srv, http.MethodGet, "/api/projects", nil, nil)
	rows := decodeJSON[[]map[string]any](t, rec)
	if len(rows) != 1 || rows[0]["title"] != "Dari Supabase" {
		t.Fatalf("harus dari supabase: %s", rec.Body.String())
	}

	rec = do(t, srv, http.MethodGet, "/api/projects/supa-proj", nil, nil)
	one := decodeJSON[map[string]any](t, rec)
	if one["slug"] != "supa-proj" {
		t.Errorf("slug harus ketemu: %v", one)
	}

	// Supabase tidak ketemu + GitHub MATI → jalur error upstream: persis
	// 500 {"error":true} ber-no-store (bukan 404 — lihat test 404 terpisah).
	rec = do(t, srv, http.MethodGet, "/api/projects/tidak-ada", nil, nil)
	if rec.Code != 500 || strings.TrimSpace(rec.Body.String()) != `{"error":true}` {
		t.Errorf("upstream mati harus 500 {\"error\":true}, dapat %d %s", rec.Code, rec.Body.String())
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("500 upstream harus no-store, dapat %q", cc)
	}
}

func TestProjectBySlugTidakDitemukan404(t *testing.T) {
	// Tanpa Supabase, GitHub mock membalas repo valid untuk semua config —
	// slug yang tidak ada di daftar harus 404 {"error":"project not found"}
	// ber-Cache-Control: no-store (jalur writeJSON default yang dulu tak teruji).
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if strings.HasSuffix(r.URL.Path, "/languages") {
			_, _ = w.Write([]byte(`{"Go":10}`))
			return
		}
		_, _ = w.Write([]byte(`{"id":1,"description":"d","homepage":null,"created_at":"2024-01-01T00:00:00Z"}`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.githubAPIBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/projects/zz-tidak-ada", nil, nil)
	if rec.Code != 404 {
		t.Fatalf("slug tak dikenal harus 404, dapat %d %s", rec.Code, rec.Body.String())
	}
	if got := decodeJSON[map[string]any](t, rec); got["error"] != "project not found" {
		t.Errorf("body 404 harus {\"error\":\"project not found\"}, dapat %v", got)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("404 slug harus no-store, dapat %q", cc)
	}
}

// ---------------------------------------------------------------------
// certificates
// ---------------------------------------------------------------------

func TestCertificatesFallback20Item(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	rec := do(t, srv, http.MethodGet, "/api/certificates", nil, nil)
	certs := decodeJSON[[]Certificate](t, rec)
	if len(certs) != 20 {
		t.Fatalf("fallback harus 20 sertifikat, dapat %d", len(certs))
	}
	if certs[0].Issuer != "Amazon Web Services" || certs[0].CredentialID != nil {
		t.Errorf("sertifikat pertama salah: %+v", certs[0])
	}
	// Raw JSON harus memuat credential_id:null seperti versi TS.
	if !strings.Contains(rec.Body.String(), `"credential_id":null`) {
		t.Errorf("raw harus ada credential_id null: %.200s", rec.Body.String())
	}
}

// ---------------------------------------------------------------------
// posts & now-reading
// ---------------------------------------------------------------------

func TestPostsDanNowReading(t *testing.T) {
	contentDir := t.TempDir()
	writeFile(t, filepath.Join(contentDir, "blog", "artikel-uji.mdx"), samplePost)
	writeFile(t, filepath.Join(contentDir, "blog", "arsip-lama.mdx"), strings.Replace(samplePost, "2026-01-15", "2024-05-05", 1))
	writeFile(t, filepath.Join(contentDir, "blog", "draft.mdx"), sampleDraft)
	writeFile(t, filepath.Join(contentDir, "now-reading.json"),
		`{"title":"The Psychology of Money","author":"Morgan Housel","isbn":"9780857197689","progress":43}`)

	srv := newTestServer(t, config.Config{ContentDir: contentDir})

	rec := do(t, srv, http.MethodGet, "/api/posts", nil, nil)
	posts := decodeJSON[[]map[string]any](t, rec)
	if len(posts) != 2 || posts[0]["slug"] != "artikel-uji" {
		t.Fatalf("posts harus 2 terurut terbaru: %s", rec.Body.String())
	}
	if _, hasContent := posts[0]["content"]; hasContent {
		t.Error("posts tidak boleh memuat content (hanya meta, seperti TS)")
	}

	rec = do(t, srv, http.MethodGet, "/api/now-reading", nil, nil)
	book := decodeJSON[map[string]any](t, rec)
	if book["cover"] != "https://covers.openlibrary.org/b/isbn/9780857197689-M.jpg" {
		t.Errorf("cover salah: %v", book["cover"])
	}
}

func TestPostsLocaleID(t *testing.T) {
	contentDir := t.TempDir()
	writeFile(t, filepath.Join(contentDir, "blog", "artikel-uji.mdx"), samplePost)
	writeFile(t, filepath.Join(contentDir, "blog", "id", "artikel-uji.mdx"),
		strings.Replace(samplePost, "Artikel Uji", "Artikel Uji ID", 1))
	writeFile(t, filepath.Join(contentDir, "blog", "arsip-lama.mdx"), strings.Replace(samplePost, "2026-01-15", "2024-05-05", 1))

	srv := newTestServer(t, config.Config{ContentDir: contentDir})

	// Tanpa parameter: EN (perilaku lama) + field locale terisi.
	rec := do(t, srv, http.MethodGet, "/api/posts", nil, nil)
	posts := decodeJSON[[]map[string]any](t, rec)
	if len(posts) != 2 || posts[0]["title"] != "Artikel Uji" || posts[0]["locale"] != "en" {
		t.Fatalf("posts EN salah: %s", rec.Body.String())
	}

	// ?locale=id: varian ID terpilih; artikel tanpa varian ID fallback EN.
	rec = do(t, srv, http.MethodGet, "/api/posts?locale=id", nil, nil)
	posts = decodeJSON[[]map[string]any](t, rec)
	if len(posts) != 2 || posts[0]["title"] != "Artikel Uji ID" || posts[0]["locale"] != "id" {
		t.Fatalf("posts ID salah: %s", rec.Body.String())
	}
	avail, _ := posts[0]["availableLocales"].([]any)
	if len(avail) != 2 {
		t.Errorf("availableLocales harus [en id], dapat %v", posts[0]["availableLocales"])
	}
	if posts[1]["locale"] != "en" {
		t.Errorf("artikel tanpa varian ID harus fallback EN, dapat %v", posts[1]["locale"])
	}
}

func TestNowReadingFileHilangNull(t *testing.T) {
	srv := newTestServer(t, config.Config{ContentDir: t.TempDir()})
	rec := do(t, srv, http.MethodGet, "/api/now-reading", nil, nil)
	if rec.Code != 200 || strings.TrimSpace(rec.Body.String()) != "null" {
		t.Errorf("harus 200 null, dapat %d %s", rec.Code, rec.Body.String())
	}
}

// ---------------------------------------------------------------------
// views
// ---------------------------------------------------------------------

func supabaseViewsMock(t *testing.T, rpcCalls *int) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.URL.Path == "/rest/v1/post_views":
			_, _ = w.Write([]byte(`[{"views":5}]`))
		case r.URL.Path == "/rest/v1/rpc/increment_post_views":
			*rpcCalls++
			if r.Header.Get("apikey") != "svc" {
				http.Error(w, "harus service role", 401)
				return
			}
			var body map[string]any
			_ = json.NewDecoder(r.Body).Decode(&body)
			if body["post_slug"] != "artikel-uji" {
				http.Error(w, "slug salah", 400)
				return
			}
			_, _ = w.Write([]byte(`6`))
		default:
			http.NotFound(w, r)
		}
	}))
}

func viewsTestServer(t *testing.T, rpcCalls *int, withService bool) *Server {
	t.Helper()
	contentDir := t.TempDir()
	writeFile(t, filepath.Join(contentDir, "blog", "artikel-uji.mdx"), samplePost)
	writeFile(t, filepath.Join(contentDir, "blog", "draft.mdx"), sampleDraft)

	mock := supabaseViewsMock(t, rpcCalls)
	t.Cleanup(mock.Close)

	cfg := config.Config{
		ContentDir: contentDir, SupabaseURL: mock.URL, SupabaseAnonKey: "anon",
	}
	if withService {
		cfg.SupabaseServiceRoleKey = "svc"
	}
	return newTestServer(t, cfg)
}

func TestViewsGetPostDanRateLimit(t *testing.T) {
	rpcCalls := 0
	srv := viewsTestServer(t, &rpcCalls, true)

	// Slug invalid
	rec := do(t, srv, http.MethodGet, "/api/views/Slug_Buruk", nil, nil)
	if rec.Code != 400 {
		t.Errorf("slug huruf besar/underscore harus 400, dapat %d", rec.Code)
	}
	// Draft → 404
	rec = do(t, srv, http.MethodGet, "/api/views/draft", nil, nil)
	if rec.Code != 404 {
		t.Errorf("draft harus 404, dapat %d", rec.Code)
	}
	// GET normal
	rec = do(t, srv, http.MethodGet, "/api/views/artikel-uji", nil, nil)
	got := decodeJSON[viewsResponse](t, rec)
	if got.Views != 5 || !got.Configured {
		t.Errorf("GET views salah: %+v", got)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("views harus no-store, dapat %q", cc)
	}

	// POST pertama increment, POST kedua dari IP sama kena rate-limit
	// dan mengembalikan count saat ini tanpa memanggil RPC lagi.
	headers := map[string]string{"X-Forwarded-For": "3.3.3.3"}
	rec = do(t, srv, http.MethodPost, "/api/views/artikel-uji", nil, headers)
	got = decodeJSON[viewsResponse](t, rec)
	if got.Views != 6 || rpcCalls != 1 {
		t.Fatalf("POST pertama harus increment ke 6 (rpc=%d): %+v", rpcCalls, got)
	}
	rec = do(t, srv, http.MethodPost, "/api/views/artikel-uji", nil, headers)
	got = decodeJSON[viewsResponse](t, rec)
	if rpcCalls != 1 {
		t.Errorf("POST kedua harus kena rate-limit (rpc tetap 1), rpc=%d", rpcCalls)
	}
	if got.Views != 5 { // readViews membaca mock yang tetap 5
		t.Errorf("saat kena limit harus kembalikan count saat ini, dapat %+v", got)
	}
}

func TestViewsTanpaServiceRoleTidakIncrement(t *testing.T) {
	rpcCalls := 0
	srv := viewsTestServer(t, &rpcCalls, false)

	rec := do(t, srv, http.MethodPost, "/api/views/artikel-uji", nil,
		map[string]string{"X-Forwarded-For": "4.4.4.4"})
	got := decodeJSON[viewsResponse](t, rec)
	if rpcCalls != 0 {
		t.Errorf("tanpa service role RPC tidak boleh dipanggil")
	}
	if got.Views != 5 || !got.Configured {
		t.Errorf("harus kembalikan count saat ini: %+v", got)
	}
}

// DB error saat baca views harus menandai error:true — bukan menyamar
// sebagai configured:false (belum terkonfigurasi).
func TestViewsErrorFlagSaatDBMati(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/rest/v1/post_views" {
			http.Error(w, "db mati", http.StatusInternalServerError)
			return
		}
		http.NotFound(w, r)
	}))
	defer mock.Close()

	contentDir := t.TempDir()
	writeFile(t, filepath.Join(contentDir, "blog", "artikel-uji.mdx"), samplePost)
	srv := newTestServer(t, config.Config{
		ContentDir: contentDir, SupabaseURL: mock.URL, SupabaseAnonKey: "anon",
		SupabaseServiceRoleKey: "svc",
	})

	rec := do(t, srv, http.MethodGet, "/api/views/artikel-uji", nil, nil)
	got := decodeJSON[viewsResponse](t, rec)
	if got.Views != 0 || got.Configured || !got.Error {
		t.Errorf("DB mati harus {0,false,error:true}, dapat %+v (body %s)", got, rec.Body.String())
	}
}

func TestNowReadingIsiNullTidakPanic(t *testing.T) {
	contentDir := t.TempDir()
	writeFile(t, filepath.Join(contentDir, "now-reading.json"), "null")
	srv := newTestServer(t, config.Config{ContentDir: contentDir})
	rec := do(t, srv, http.MethodGet, "/api/now-reading", nil, nil)
	if rec.Code != 200 || strings.TrimSpace(rec.Body.String()) != "null" {
		t.Errorf("file berisi null harus dibalas 200 null, dapat %d %s", rec.Code, rec.Body.String())
	}
}

func TestCertificatesJalurSupabase(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/rest/v1/certificates" {
			http.NotFound(w, r)
			return
		}
		if !strings.Contains(r.URL.RawQuery, "issued_date.desc") {
			t.Errorf("query certificates harus order issued_date.desc, dapat %s", r.URL.RawQuery)
		}
		_, _ = w.Write([]byte(`[{"id":"s1","title":"Dari DB","issuer":"Issuer","thumbnail_url":null,"certificate_url":null,"credential_id":null,"issued_date":"2026-01-01"}]`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{SupabaseURL: mock.URL, SupabaseAnonKey: "anon"})
	rec := do(t, srv, http.MethodGet, "/api/certificates", nil, nil)
	certs := decodeJSON[[]Certificate](t, rec)
	if len(certs) != 1 || certs[0].Title != "Dari DB" {
		t.Fatalf("certificates harus dari Supabase: %s", rec.Body.String())
	}
}

// Drift guard: fallback statis Go HARUS sama dengan sumber TS-nya.
// Bila salah satu sisi diedit tanpa sisi lain, test ini gagal di CI.
func TestDriftGuardSertifikatVsTS(t *testing.T) {
	raw, err := os.ReadFile("../../../src/data/certificates.ts")
	if err != nil {
		t.Fatalf("baca certificates.ts: %v", err)
	}
	matches := regexp.MustCompile(`title:\s*"([^"]+)"`).FindAllStringSubmatch(string(raw), -1)
	if len(matches) != len(fallbackCertificates) {
		t.Fatalf("jumlah judul TS (%d) != Go (%d)", len(matches), len(fallbackCertificates))
	}
	for i, m := range matches {
		if m[1] != fallbackCertificates[i].Title {
			t.Errorf("judul ke-%d drift: TS=%q Go=%q", i, m[1], fallbackCertificates[i].Title)
		}
	}
}

func TestDriftGuardRepoConfigVsTS(t *testing.T) {
	raw, err := os.ReadFile("../../../src/lib/github.ts")
	if err != nil {
		t.Fatalf("baca github.ts: %v", err)
	}
	matches := regexp.MustCompile(`description:\s*"([^"]+)"`).FindAllStringSubmatch(string(raw), -1)
	goDescs := []string{}
	for _, c := range repoConfigs {
		if c.description != "" {
			goDescs = append(goDescs, c.description)
		}
	}
	if len(matches) != len(goDescs) {
		t.Fatalf("jumlah deskripsi TS (%d) != Go (%d)", len(matches), len(goDescs))
	}
	for i, m := range matches {
		if m[1] != goDescs[i] {
			t.Errorf("deskripsi repo ke-%d drift:\n TS=%q\n Go=%q", i, m[1], goDescs[i])
		}
	}
}

// Drift guard lanjutan: field sertifikat lain (issuer/tanggal) & identitas
// repo config juga harus sama dengan sumber TS.
func TestDriftGuardSertifikatFieldLainVsTS(t *testing.T) {
	raw, err := os.ReadFile("../../../src/data/certificates.ts")
	if err != nil {
		t.Fatalf("baca certificates.ts: %v", err)
	}
	// thumbnail_url di TS memakai konstanta (AWS, GOOG, ...) — resolve dulu.
	consts := map[string]string{}
	for _, m := range regexp.MustCompile(`const\s+(\w+)\s*=\s*"([^"]+)"`).FindAllStringSubmatch(string(raw), -1) {
		consts[m[1]] = m[2]
	}
	fields := []struct {
		name   string
		quoted bool
		pick   func(Certificate) string
	}{
		{"issuer", true, func(c Certificate) string { return c.Issuer }},
		{"issued_date", true, func(c Certificate) string { return c.IssuedDate }},
		{"thumbnail_url", false, func(c Certificate) string {
			if c.ThumbnailURL == nil {
				return ""
			}
			return *c.ThumbnailURL
		}},
	}
	for _, f := range fields {
		var matches [][]string
		if f.quoted {
			matches = regexp.MustCompile(f.name+`:\s*"([^"]+)"`).FindAllStringSubmatch(string(raw), -1)
		} else {
			for _, m := range regexp.MustCompile(f.name+`:\s*([A-Za-z0-9_]+|"[^"]+")`).FindAllStringSubmatch(string(raw), -1) {
				v := consts[m[1]]
				if strings.HasPrefix(m[1], `"`) {
					// Literal string: tanpa trim tanda kutip, lookup ke map
					// konstanta selalu "" → drift lolos diam-diam (false-green).
					v = strings.Trim(m[1], `"`)
				}
				matches = append(matches, []string{m[0], v})
			}
		}
		if len(matches) != len(fallbackCertificates) {
			t.Fatalf("%s: jumlah TS (%d) != Go (%d)", f.name, len(matches), len(fallbackCertificates))
		}
		for i, m := range matches {
			if m[1] != f.pick(fallbackCertificates[i]) {
				t.Errorf("%s sertifikat ke-%d drift: TS=%q Go=%q", f.name, i, m[1], f.pick(fallbackCertificates[i]))
			}
		}
	}
}

func TestDriftGuardRepoIdentitasVsTS(t *testing.T) {
	raw, err := os.ReadFile("../../../src/lib/github.ts")
	if err != nil {
		t.Fatalf("baca github.ts: %v", err)
	}
	names := regexp.MustCompile(`"([A-Za-z0-9_-]+)":\s*\{`).FindAllStringSubmatch(string(raw), -1)
	if len(names) != len(repoConfigs) {
		t.Fatalf("jumlah repo TS (%d) != Go (%d)", len(names), len(repoConfigs))
	}
	for i, m := range names {
		if m[1] != repoConfigs[i].name {
			t.Errorf("repo ke-%d drift: TS=%q Go=%q", i, m[1], repoConfigs[i].name)
		}
	}
}

func TestDriftGuardRepoDescriptionEnVsTS(t *testing.T) {
	raw, err := os.ReadFile("../../../src/lib/github.ts")
	if err != nil {
		t.Fatalf("baca github.ts: %v", err)
	}
	matches := regexp.MustCompile(`descriptionEn:\s*"([^"]+)"`).FindAllStringSubmatch(string(raw), -1)
	goDescs := []string{}
	for _, c := range repoConfigs {
		if c.descriptionEN != "" {
			goDescs = append(goDescs, c.descriptionEN)
		}
	}
	if len(matches) != len(goDescs) {
		t.Fatalf("jumlah descriptionEn TS (%d) != Go (%d)", len(matches), len(goDescs))
	}
	for i, m := range matches {
		if m[1] != goDescs[i] {
			t.Errorf("descriptionEn repo ke-%d drift:\n TS=%q\n Go=%q", i, m[1], goDescs[i])
		}
	}
}
