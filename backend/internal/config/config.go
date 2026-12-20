// Package config membaca semua konfigurasi backend Go dari environment variable.
//
// Nama env var sengaja MENYAMAKAN dengan yang sudah dipakai Next.js
// (mis. WEB3FORMS_ACCESS_KEY, SPOTIFY_CLIENT_ID, FMP_API_KEY) supaya di VPS
// satu set secret bisa dipakai bersama oleh service `web` (Next.js) dan
// service `api` (Go) tanpa nilai yang diduplikasi.
package config

import (
	"bufio"
	"net/netip"
	"os"
	"strings"
)

// Config adalah seluruh konfigurasi runtime backend.
type Config struct {
	// Port: env PORT (diisi platform seperti Coolify) atau API_PORT, default 8080.
	// 8080 dipilih supaya tidak bentrok dengan Next.js di 3000 saat development lokal.
	Port string

	// ContentDir adalah folder berisi blog (*.mdx) dan now-reading.json.
	// Default "content" relatif terhadap working directory proses.
	ContentDir string

	// FilesDir adalah folder berkas statis yang disajikan di /files/*
	// (subfolder certificates/ dan projects/). Env FILES_DIR, default
	// "files" relatif terhadap working directory proses.
	FilesDir string

	// Supabase: URL/key anon dipakai untuk baca publik (PostgREST),
	// service role hanya untuk RPC increment view + tabel api_cache.
	SupabaseURL            string
	SupabaseAnonKey        string
	SupabaseServiceRoleKey string

	// Secret upstream (server-only).
	Web3FormsAccessKey      string
	SpotifyClientID         string
	SpotifyClientSecret     string
	SpotifyRefreshToken     string
	WakaTimeAPIKey          string
	WakaTimeOAuthToken      string
	GitHubToken             string
	FMPAPIKey               string
	OpenRouterManagementKey string

	// Brilliant bersifat manual (tidak ada API publik) — diisi dari env.
	BrilliantStreak           string
	BrilliantTotalXP          string
	BrilliantLessonsCompleted string
	BrilliantCoursesJSON      string

	// Username widget. Default menyamakan dengan hardcode di versi TypeScript.
	MediumUsername     string
	DevToUsername      string
	DuolingoUsername   string
	MonkeytypeUsername string
	WeatherLocation    string

	// TrustedProxyCIDRs: daftar CIDR proxy tepercaya untuk X-Forwarded-For.
	// Kosong = header forwarded diabaikan, rate-limit memakai RemoteAddr.
	TrustedProxyCIDRs []string

	// CORSAllowedOrigins: daftar origin yang boleh memanggil API secara
	// cross-origin. Kosong = tidak ada header CORS (normalnya request datang
	// same-origin lewat rewrite Next.js, jadi CORS memang tidak dibutuhkan).
	CORSAllowedOrigins []string
}

const placeholderSupabaseURL = "https://placeholder.supabase.co"

func envFirst(keys ...string) string {
	for _, k := range keys {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return v
		}
	}
	return ""
}

func envDefault(key, def string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return def
}

// Load membaca konfigurasi dari environment saat ini.
func Load() Config {
	cors := []string{}
	if raw := os.Getenv("CORS_ALLOWED_ORIGINS"); strings.TrimSpace(raw) != "" {
		for _, o := range strings.Split(raw, ",") {
			if o = strings.TrimSpace(o); o != "" {
				cors = append(cors, o)
			}
		}
	}

	return Config{
		Port:       envFirst("API_PORT", "PORT"),
		ContentDir: detectContentDir(),
		FilesDir:   envDefault("FILES_DIR", "files"),

		SupabaseURL:            strings.TrimRight(envFirst("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"), "/"),
		SupabaseAnonKey:        envFirst("SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY"),
		SupabaseServiceRoleKey: envFirst("SUPABASE_SERVICE_ROLE_KEY"),

		Web3FormsAccessKey:      envFirst("WEB3FORMS_ACCESS_KEY"),
		SpotifyClientID:         envFirst("SPOTIFY_CLIENT_ID"),
		SpotifyClientSecret:     envFirst("SPOTIFY_CLIENT_SECRET"),
		SpotifyRefreshToken:     envFirst("SPOTIFY_REFRESH_TOKEN"),
		WakaTimeAPIKey:          envFirst("WAKATIME_API_KEY"),
		WakaTimeOAuthToken:      envFirst("WAKATIME_OAUTH_TOKEN"),
		GitHubToken:             envFirst("GITHUB_TOKEN"),
		FMPAPIKey:               envFirst("FMP_API_KEY"),
		OpenRouterManagementKey: envFirst("OPENROUTER_MANAGEMENT_KEY"),

		BrilliantStreak:           os.Getenv("BRILLIANT_STREAK"),
		BrilliantTotalXP:          os.Getenv("BRILLIANT_TOTAL_XP"),
		BrilliantLessonsCompleted: os.Getenv("BRILLIANT_LESSONS_COMPLETED"),
		BrilliantCoursesJSON:      os.Getenv("BRILLIANT_COURSES_JSON"),

		MediumUsername:     envDefault("MEDIUM_USERNAME", "nateeki"),
		DevToUsername:      envDefault("DEVTO_USERNAME", "nateeki"),
		DuolingoUsername:   envDefault("DUOLINGO_USERNAME", "EKI"),
		MonkeytypeUsername: envDefault("MONKEYTYPE_USERNAME", "NeiaKI"),
		WeatherLocation:    envDefault("WEATHER_LOCATION", "Tangerang+Selatan"),

		TrustedProxyCIDRs:  parseCIDRList(os.Getenv("TRUSTED_PROXY_CIDRS")),
		CORSAllowedOrigins: cors,
	}
}

// detectContentDir menentukan folder konten:
//  1. CONTENT_DIR bila di-set eksplisit (production/Docker).
//  2. "content" bila ada di working directory saat ini (jalan dari root repo).
//  3. "../content" bila tidak (jalan dari folder backend/ saat development).
//  4. default "content".
//
// Tanpa ini, `go run ./cmd/server` dari folder backend/ akan diam-diam
// membaca folder yang salah: /api/posts kosong dan semua views 404.
func detectContentDir() string {
	if v := strings.TrimSpace(os.Getenv("CONTENT_DIR")); v != "" {
		return v
	}
	if st, err := os.Stat("content/blog"); err == nil && st.IsDir() {
		return "content"
	}
	if st, err := os.Stat("../content/blog"); err == nil && st.IsDir() {
		return "../content"
	}
	return "content"
}

// parseCIDRList memvalidasi daftar CIDR comma-separated; entri invalid dibuang.
func parseCIDRList(raw string) []string {
	out := []string{}
	for _, part := range strings.Split(raw, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		if _, err := netip.ParsePrefix(part); err == nil {
			out = append(out, part)
		}
	}
	return out
}

// Addr mengembalikan alamat listen, mis. ":8080".
func (c Config) Addr() string {
	if c.Port == "" {
		return ":8080"
	}
	return ":" + c.Port
}

// SupabaseConfigured melaporkan apakah Supabase terisi nyata
// (bukan placeholder). Tanpa Supabase, backend tetap jalan dengan
// fallback statis — sama seperti versi TypeScript.
func (c Config) SupabaseConfigured() bool {
	return c.SupabaseURL != "" &&
		c.SupabaseAnonKey != "" &&
		c.SupabaseURL != placeholderSupabaseURL
}

// AdminConfigured: service role tersedia → boleh tulis api_cache & RPC view.
func (c Config) AdminConfigured() bool {
	return c.SupabaseConfigured() && c.SupabaseServiceRoleKey != ""
}

// LoadDotEnv memuat file .env sederhana (KEY=VALUE) untuk development lokal,
// tanpa menimpa env yang sudah ada di proses. Nilai tidak pernah dicetak.
// Ini membuat `go run ./cmd/server` langsung bisa membaca ../.env.local
// yang sudah dipakai Next.js — tidak perlu export manual satu-satu.
func LoadDotEnv(paths ...string) {
	for _, path := range paths {
		f, err := os.Open(path)
		if err != nil {
			continue
		}
		func() {
			defer f.Close()
			sc := bufio.NewScanner(f)
			// Baris env bisa panjang (token) — beri buffer besar.
			sc.Buffer(make([]byte, 0, 64*1024), 1024*1024)
			for sc.Scan() {
				line := strings.TrimSpace(sc.Text())
				if line == "" || strings.HasPrefix(line, "#") {
					continue
				}
				line = strings.TrimPrefix(line, "export ")
				key, val, ok := strings.Cut(line, "=")
				if !ok {
					continue
				}
				key = strings.TrimSpace(key)
				val = strings.TrimSpace(val)
				// Lepas quote pembungkus bila ada.
				if len(val) >= 2 {
					if (val[0] == '"' && val[len(val)-1] == '"') || (val[0] == '\'' && val[len(val)-1] == '\'') {
						val = val[1 : len(val)-1]
					}
				}
				if key != "" {
					if _, exists := os.LookupEnv(key); !exists {
						os.Setenv(key, val)
					}
				}
			}
		}()
	}
}
