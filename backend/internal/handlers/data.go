package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode"
)

// ---------------------------------------------------------------------
// Profile — padanan /api/profile (fallback identik dengan versi TS bila
// Supabase kosong / belum dikonfigurasi).
// ---------------------------------------------------------------------

type profileFallback struct {
	ID           string          `json:"id"`
	FullName     string          `json:"full_name"`
	Username     string          `json:"username"`
	AvatarURL    *string         `json:"avatar_url"`
	Bio          *string         `json:"bio"`
	Tagline      *string         `json:"tagline"`
	CVURL        *string         `json:"cv_url"`
	SocialLinks  json.RawMessage `json:"social_links"`
	IsOpenToWork bool            `json:"is_open_to_work"`
	UpdatedAt    string          `json:"updated_at"`
	Configured   bool            `json:"configured"`
}

func fallbackProfile() profileFallback {
	bio := "A passionate software engineer and 3D artist based in Indonesia. I love building things on the web, crafting 3D assets, and tinkering with Linux."
	tagline := "Software Engineer · 3D Artist · Linux Enthusiast"
	return profileFallback{
		ID:           "00000000-0000-0000-0000-000000000000",
		FullName:     "Febiyanto Rizki Qurbandi",
		Username:     "neki",
		AvatarURL:    nil,
		Bio:          &bio,
		Tagline:      &tagline,
		CVURL:        nil,
		SocialLinks:  json.RawMessage(`{}`),
		IsOpenToWork: true,
		UpdatedAt:    "1970-01-01T00:00:00.000Z",
		Configured:   false,
	}
}

func (s *Server) profile(w http.ResponseWriter, r *http.Request) {
	fallback := fallbackProfile()
	if !s.supabaseConfigured() {
		writeBytes(w, http.StatusOK, mustJSON(fallback), publicCacheHeaders(300))
		return
	}
	row, found, err := s.supa.Profile(r.Context())
	if err != nil || !found {
		writeBytes(w, http.StatusOK, mustJSON(fallback), publicCacheHeaders(300))
		return
	}
	// Suntikkan field `configured` ke baris mentah dari Supabase.
	var obj map[string]json.RawMessage
	if err := json.Unmarshal(row, &obj); err != nil {
		writeBytes(w, http.StatusOK, mustJSON(fallback), publicCacheHeaders(300))
		return
	}
	obj["configured"] = json.RawMessage("true")
	body, err := json.Marshal(obj)
	if err != nil {
		writeBytes(w, http.StatusOK, mustJSON(fallback), publicCacheHeaders(300))
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(300))
}

// ---------------------------------------------------------------------
// Projects — padanan lib/data.ts + lib/github.ts.
//   1. Supabase (bila dikonfigurasi) memakai anon key PostgREST.
//   2. Gagal/tidak dikonfigurasi → GitHub API (cache 900 dtk).
// ---------------------------------------------------------------------

// Project adalah bentuk baris project pada jalur fallback GitHub,
// sama persis dengan objek yang dibangun fetchGithubProjects di TS.
type Project struct {
	ID              string   `json:"id"`
	Slug            string   `json:"slug"`
	Title           string   `json:"title"`
	Description     string   `json:"description"`
	DescriptionEN   *string  `json:"description_en"`
	LongDescription string   `json:"long_description"`
	ThumbnailURL    *string  `json:"thumbnail_url"`
	Screenshots     []string `json:"screenshots"`
	TechStack       []string `json:"tech_stack"`
	WebsiteURL      *string  `json:"website_url"`
	SourceURL       string   `json:"source_url"`
	IsFeatured      bool     `json:"is_featured"`
	CreatedAt       string   `json:"created_at"`
}

const githubOwner = "NeiaKI"

type repoConfig struct {
	name          string
	title         string // kosong = turunkan dari nama repo
	description   string
	descriptionEN string
	websiteURL    string
	thumbnail     string
}

// Urutan sama dengan REPO_CONFIG di lib/github.ts.
var repoConfigs = []repoConfig{
	{
		name:          "SISTEM-INFORMASI-MANAJEMEN",
		title:         "AcadTrack",
		description:   "Platform manajemen tugas & proyek kuliah untuk mahasiswa dan dosen — submit, review, dan pantau progres kelas dalam satu dashboard.",
		descriptionEN: "Task & project management platform for university students and lecturers — submit, review, and track class progress in one dashboard.",
		thumbnail:     "/images/projects/sistem-informasi-manajemen.png",
	},
	{
		name:          "inventaris-lab",
		description:   "Sistem Informasi Inventaris Laboratorium Komputer — SMK Bintang Nusantara.",
		descriptionEN: "Computer Laboratory Inventory Information System — SMK Bintang Nusantara.",
		websiteURL:    "https://inventaris-lab-two.vercel.app/",
		thumbnail:     "/images/projects/inventaris-lab.png",
	},
	{
		name:          "portofolio-3d-asset",
		description:   "Koleksi aset 3D stylized-realistic untuk game, cinematic, dan visual storytelling — model interaktif berbasis web menggunakan Three.js.",
		descriptionEN: "Collection of stylized-realistic 3D assets for games, cinematics, and visual storytelling — interactive web-based models using Three.js.",
		websiteURL:    "https://portofolio-3d-asset.vercel.app/",
		thumbnail:     "/images/projects/portofolio-3d-asset.png",
	},
}

func slugifyRepo(repo string) string {
	// Padanan: repo.toLowerCase().replace(/[^a-z0-9]+/g, "-")
	lower := strings.ToLower(repo)
	return regexp.MustCompile(`[^a-z0-9]+`).ReplaceAllString(lower, "-")
}

func titleFromRepo(repo string) string {
	// Padanan: ganti -/_ dengan spasi, kapitalisasi tiap kata, huruf lain lowercase.
	replaced := strings.NewReplacer("-", " ", "_", " ").Replace(repo)
	words := strings.Fields(replaced)
	for i, word := range words {
		runes := []rune(strings.ToLower(word))
		if len(runes) == 0 {
			continue
		}
		runes[0] = unicode.ToUpper(runes[0])
		words[i] = string(runes)
	}
	return strings.Join(words, " ")
}

func thumbnailFor(cfg repoConfig, websiteURL string) string {
	if cfg.thumbnail != "" {
		return cfg.thumbnail
	}
	if websiteURL != "" {
		return "https://image.thum.io/get/width/800/crop/500/noanimate/" + websiteURL
	}
	return fmt.Sprintf("https://opengraph.githubassets.com/1/%s/%s", githubOwner, cfg.name)
}

type ghRepo struct {
	ID          any     `json:"id"`
	Description *string `json:"description"`
	Homepage    *string `json:"homepage"`
	HTMLURL     *string `json:"html_url"`
	CreatedAt   *string `json:"created_at"`
}

// orderedKeys mengembalikan kunci objek JSON sesuai urutan kemunculannya.
// Penting: encoding/json ke map Go mengacak urutan, sedangkan tech_stack
// versi TS memakai Object.keys() yang mempertahankan urutan fixture GitHub.
func orderedKeys(raw []byte) []string {
	keys := []string{}
	dec := json.NewDecoder(bytes.NewReader(raw))
	// Lewati token pembuka '{'
	if _, err := dec.Token(); err != nil {
		return keys
	}
	for dec.More() {
		tok, err := dec.Token()
		if err != nil {
			break
		}
		if key, ok := tok.(string); ok {
			keys = append(keys, key)
		}
		// Lewati value milik key tersebut.
		var skip any
		if err := dec.Decode(&skip); err != nil {
			break
		}
	}
	return keys
}

func repoIDString(v any, fallback string) string {
	if v == nil {
		return fallback
	}
	switch n := v.(type) {
	case float64:
		return fmt.Sprintf("%d", int64(n))
	case string:
		if n != "" {
			return n
		}
	}
	return fallback
}

func (s *Server) fetchOneGithubProject(ctx context.Context, cfg repoConfig) (Project, error) {
	headers := map[string]string{"Accept": "application/vnd.github+json"}
	if s.cfg.GitHubToken != "" {
		headers["Authorization"] = "Bearer " + s.cfg.GitHubToken
	}

	// fetchGitHub melakukan satu GET. Perbaikan atas versi TS: bila token
	// yang dikonfigurasi sudah kedaluwarsa/dicabut GitHub membalas 401 dan
	// versi TS menyerah (tech_stack & metadata kosong). Di sini kita coba
	// sekali lagi TANPA auth — rate limit anonim lebih kecil, tetapi cache
	// 15 menit menahan jumlah request (6 per 15 menit). Perilaku sukses
	// (token valid) tidak berubah.
	fetchGitHub := func(url string) (int, []byte, error) {
		c, cancel := withTimeout(ctx, 15*time.Second)
		defer cancel()
		st, b, err := s.doUpstream(c, http.MethodGet, url, headers, nil)
		if err == nil && st == http.StatusUnauthorized && s.cfg.GitHubToken != "" {
			noAuth := map[string]string{"Accept": "application/vnd.github+json"}
			st, b, err = s.doUpstream(c, http.MethodGet, url, noAuth, nil)
		}
		return st, b, err
	}

	repoURL := fmt.Sprintf("%s/repos/%s/%s", strings.TrimRight(s.githubAPIBase, "/"), githubOwner, cfg.name)
	langURL := repoURL + "/languages"

	type result struct {
		status int
		body   []byte
		err    error
	}
	repoCh := make(chan result, 1)
	langCh := make(chan result, 1)
	go func() {
		st, b, err := fetchGitHub(repoURL)
		repoCh <- result{st, b, err}
	}()
	go func() {
		st, b, err := fetchGitHub(langURL)
		langCh <- result{st, b, err}
	}()
	repoRes := <-repoCh
	langRes := <-langCh

	// Error transport = gagal total, meniru Promise.all versi TS yang reject.
	if repoRes.err != nil {
		return Project{}, repoRes.err
	}
	if langRes.err != nil {
		return Project{}, langRes.err
	}

	var repo ghRepo
	if is2xx(repoRes.status) {
		_ = json.Unmarshal(repoRes.body, &repo)
	}

	website := cfg.websiteURL
	if website == "" && repo.Homepage != nil {
		website = *repo.Homepage
	}
	var websitePtr *string
	if website != "" || repo.Homepage != nil {
		// homepage kosong pun tetap diteruskan TS sebagai "" (bukan null)
		// lewat ?? — pertahankan: pakai string efektif apa adanya.
		w := website
		if cfg.websiteURL == "" && repo.Homepage != nil {
			w = *repo.Homepage
		}
		websitePtr = &w
	}

	description := cfg.description
	if description == "" && repo.Description != nil {
		description = *repo.Description
	}
	if description == "" {
		description = cfg.name
	}

	techStack := []string{}
	if is2xx(langRes.status) {
		keys := orderedKeys(langRes.body)
		if len(keys) > 5 {
			keys = keys[:5]
		}
		techStack = keys
	}

	sourceURL := fmt.Sprintf("https://github.com/%s/%s", githubOwner, cfg.name)
	if repo.HTMLURL != nil {
		sourceURL = *repo.HTMLURL
	}

	createdAt := time.Now().UTC().Format("2006-01-02T15:04:05.000Z")
	if repo.CreatedAt != nil && *repo.CreatedAt != "" {
		createdAt = *repo.CreatedAt
	}

	thumb := thumbnailFor(cfg, website)
	title := cfg.title
	if title == "" {
		title = titleFromRepo(cfg.name)
	}

	return Project{
		ID:              repoIDString(repo.ID, cfg.name),
		Slug:            slugifyRepo(cfg.name),
		Title:           title,
		Description:     description,
		DescriptionEN:   strPtrOrNil(cfg.descriptionEN),
		LongDescription: description,
		ThumbnailURL:    &thumb,
		Screenshots:     []string{},
		TechStack:       techStack,
		WebsiteURL:      websitePtr,
		SourceURL:       sourceURL,
		IsFeatured:      true,
		CreatedAt:       createdAt,
	}, nil
}

func (s *Server) fetchGithubProjects(ctx context.Context) ([]Project, error) {
	results := make([]Project, len(repoConfigs))
	errs := make([]error, len(repoConfigs))
	var wg sync.WaitGroup
	for i, cfg := range repoConfigs {
		wg.Add(1)
		go func(idx int, c repoConfig) {
			defer wg.Done()
			p, err := s.fetchOneGithubProject(ctx, c)
			results[idx] = p
			errs[idx] = err
		}(i, cfg)
	}
	wg.Wait()
	for _, err := range errs {
		if err != nil {
			return nil, err
		}
	}
	return results, nil
}

// githubProjectsCachedBytes = getGithubProjectsCached (TTL 900 dtk, dual-layer).
func (s *Server) githubProjectsCachedBytes(ctx context.Context) ([]byte, error) {
	return s.cached(ctx, "github:projects", 900*time.Second, func(ctx context.Context) ([]byte, error) {
		projects, err := s.fetchGithubProjects(ctx)
		if err != nil {
			return nil, err
		}
		return marshalJSON(projects)
	})
}

// getProjectsData meniru getProjects() di lib/data.ts dan mengembalikan
// JSON mentah: Supabase bila terkonfigurasi & sukses, selain itu GitHub.
func (s *Server) getProjectsData(ctx context.Context) ([]byte, error) {
	if s.supabaseConfigured() {
		if rows, err := s.supa.Projects(ctx); err == nil {
			return marshalJSON(rows)
		}
		// Gagal → fallback GitHub, sama seperti catch di versi TS.
	}
	return s.githubProjectsCachedBytes(ctx)
}

func (s *Server) projects(w http.ResponseWriter, r *http.Request) {
	body, err := s.getProjectsData(r.Context())
	if err != nil {
		writeBytes(w, http.StatusInternalServerError, []byte(`[]`), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(900))
}

func (s *Server) projectBySlug(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")

	// Slug proyek yang sah selalu [a-z0-9-] (slugifyRepo) — slug berisi
	// karakter filter PostgREST (koma/kurung) ditolak sebelum query,
	// konsisten dengan validasi slug di /api/views.
	if !slugViewsRe.MatchString(slug) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "project not found"})
		return
	}

	if s.supabaseConfigured() {
		row, found, err := s.supa.ProjectBySlug(r.Context(), slug)
		if err == nil && found {
			writeBytes(w, http.StatusOK, row, publicCacheHeaders(300))
			return
		}
		// Error/tidak ketemu di Supabase → cari di fallback GitHub (perilaku lib/data.ts).
	}

	body, err := s.githubProjectsCachedBytes(r.Context())
	if err != nil {
		writeBytes(w, http.StatusInternalServerError, []byte(`{"error":true}`), noStore)
		return
	}
	var projects []Project
	if err := json.Unmarshal(body, &projects); err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "project not found"})
		return
	}
	for _, p := range projects {
		if p.Slug == slug {
			writeBytes(w, http.StatusOK, mustJSON(p), publicCacheHeaders(300))
			return
		}
	}
	writeJSON(w, http.StatusNotFound, map[string]string{"error": "project not found"})
}

// githubProjects — padanan GET /api/github.
func (s *Server) githubProjects(w http.ResponseWriter, r *http.Request) {
	body, err := s.githubProjectsCachedBytes(r.Context())
	if err != nil {
		writeBytes(w, http.StatusInternalServerError, []byte(`[]`), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(900))
}

// ---------------------------------------------------------------------
// Certificates — padanan getCertificates(): Supabase (issued_date desc)
// atau daftar statis bawaan. Daftar statis disalin persis dari
// src/data/certificates.ts.
// ---------------------------------------------------------------------

type Certificate struct {
	ID             string  `json:"id"`
	Title          string  `json:"title"`
	Issuer         string  `json:"issuer"`
	ThumbnailURL   *string `json:"thumbnail_url"`
	CertificateURL *string `json:"certificate_url"`
	CredentialID   *string `json:"credential_id"`
	IssuedDate     string  `json:"issued_date"`
}

func strPtr(s string) *string { return &s }

func strPtrOrNil(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

var fallbackCertificates = []Certificate{
	{ID: "1", Title: "AWS Amplify Getting Started", Issuer: "Amazon Web Services", ThumbnailURL: strPtr("/icons/aws.svg"), IssuedDate: "2025-12-01"},
	{ID: "2", Title: "AWS Command Line Interface (CLI) Basics", Issuer: "Amazon Web Services", ThumbnailURL: strPtr("/icons/aws.svg"), IssuedDate: "2025-12-01"},
	{ID: "3", Title: "Introduction to Amazon CloudFront", Issuer: "Amazon Web Services", ThumbnailURL: strPtr("/icons/aws.svg"), IssuedDate: "2025-12-01"},
	{ID: "4", Title: "Job Roles in the Cloud", Issuer: "Amazon Web Services", ThumbnailURL: strPtr("/icons/aws.svg"), IssuedDate: "2025-12-01"},
	{ID: "5", Title: "AWS Certified Cloud Practitioner — Practice Question Set (CLF-C02)", Issuer: "Amazon Web Services", ThumbnailURL: strPtr("/icons/aws.svg"), IssuedDate: "2025-12-01"},
	{ID: "6", Title: "AWS For Front-End Engineers, v2", Issuer: "Frontend Masters", ThumbnailURL: strPtr("/icons/frontend-masters.svg"), IssuedDate: "2025-11-01"},
	{ID: "7", Title: "AWS Educate Introduction to Generative AI", Issuer: "Amazon Web Services", ThumbnailURL: strPtr("/icons/aws.svg"), IssuedDate: "2025-07-01"},
	{ID: "8", Title: "Financial Literacy 101", Issuer: "Dicoding Indonesia", ThumbnailURL: strPtr("/icons/dicoding.svg"), IssuedDate: "2025-05-01"},
	{ID: "9", Title: "Automate Data Capture at Scale with Document AI", Issuer: "Google", ThumbnailURL: strPtr("/icons/google.svg"), IssuedDate: "2025-02-01"},
	{ID: "10", Title: "Boost Productivity with Gemini in BigQuery", Issuer: "Google", ThumbnailURL: strPtr("/icons/google.svg"), IssuedDate: "2025-02-01"},
	{ID: "11", Title: "React and TypeScript", Issuer: "Frontend Masters", ThumbnailURL: strPtr("/icons/frontend-masters.svg"), IssuedDate: "2025-01-15"},
	{ID: "12", Title: "Introduction to Go Programming", Issuer: "Udemy", ThumbnailURL: strPtr("/icons/udemy.svg"), IssuedDate: "2024-12-10"},
	{ID: "13", Title: "Docker & Kubernetes: The Practical Guide", Issuer: "Udemy", ThumbnailURL: strPtr("/icons/udemy.svg"), IssuedDate: "2024-11-20"},
	{ID: "14", Title: "Belajar Dasar Pemrograman Web", Issuer: "Dicoding Indonesia", ThumbnailURL: strPtr("/icons/dicoding.svg"), IssuedDate: "2024-10-05"},
	{ID: "15", Title: "PostgreSQL for Everybody", Issuer: "Coursera", ThumbnailURL: strPtr("/icons/coursera.svg"), IssuedDate: "2024-09-01"},
	{ID: "16", Title: "Blender 3D: Your First 3D Character", Issuer: "Udemy", ThumbnailURL: strPtr("/icons/udemy.svg"), IssuedDate: "2024-08-10"},
	{ID: "17", Title: "Introduction to Linux", Issuer: "Linux Foundation", ThumbnailURL: strPtr("/icons/linux-foundation.svg"), IssuedDate: "2024-07-01"},
	{ID: "18", Title: "Belajar Fundamental Aplikasi Back-End", Issuer: "Dicoding Indonesia", ThumbnailURL: strPtr("/icons/dicoding.svg"), IssuedDate: "2024-06-15"},
	{ID: "19", Title: "Complete Next.js Developer in 2024", Issuer: "Udemy", ThumbnailURL: strPtr("/icons/udemy.svg"), IssuedDate: "2024-05-20"},
	{ID: "20", Title: "Google Cloud Fundamentals: Core Infrastructure", Issuer: "Google", ThumbnailURL: strPtr("/icons/google.svg"), IssuedDate: "2024-04-10"},
}

func (s *Server) certificates(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	if s.supabaseConfigured() {
		body, err := s.cached(ctx, "supabase:certificates", 300*time.Second, func(ctx context.Context) ([]byte, error) {
			rows, err := s.supa.Certificates(ctx)
			if err != nil {
				return nil, err
			}
			return marshalJSON(rows)
		})
		if err == nil {
			writeBytes(w, http.StatusOK, body, publicCacheHeaders(300))
			return
		}
		// Gagal → fallback statis di bawah.
	}

	body, _ := marshalJSON(fallbackCertificates)
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(300))
}
