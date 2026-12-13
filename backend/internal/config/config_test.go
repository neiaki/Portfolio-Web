package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLoadEnvUtamaDanFallback(t *testing.T) {
	t.Setenv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co/")
	t.Setenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key")
	t.Setenv("SUPABASE_SERVICE_ROLE_KEY", "svc-key")
	t.Setenv("API_PORT", "9090")
	t.Setenv("PORT", "3000")

	cfg := Load()
	if cfg.SupabaseURL != "https://abc.supabase.co" {
		t.Errorf("URL harus tanpa trailing slash, dapat %q", cfg.SupabaseURL)
	}
	if !cfg.SupabaseConfigured() || !cfg.AdminConfigured() {
		t.Error("Supabase harus terkonfigurasi penuh")
	}
	if cfg.Addr() != ":9090" {
		t.Errorf("API_PORT harus menang atas PORT, dapat %s", cfg.Addr())
	}
}

func TestPlaceholderDianggapBelumDikonfigurasi(t *testing.T) {
	t.Setenv("NEXT_PUBLIC_SUPABASE_URL", "https://placeholder.supabase.co")
	t.Setenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon")
	cfg := Load()
	if cfg.SupabaseConfigured() {
		t.Error("placeholder tidak boleh dianggap configured")
	}
}

func TestDetectContentDirDariFolderBackend(t *testing.T) {
	// Reproduksi bug lokal: proses jalan dari backend/, konten di ../content.
	root := t.TempDir()
	backendDir := filepath.Join(root, "backend")
	if err := os.MkdirAll(filepath.Join(root, "content", "blog"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(backendDir, 0o755); err != nil {
		t.Fatal(err)
	}
	oldWd, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(oldWd) })
	if err := os.Chdir(backendDir); err != nil {
		t.Fatal(err)
	}
	t.Setenv("CONTENT_DIR", "")

	if got := detectContentDir(); got != "../content" {
		t.Errorf("dari backend/ harus ../content, dapat %q", got)
	}

	// Dari root repo harus "content".
	if err := os.Chdir(root); err != nil {
		t.Fatal(err)
	}
	if got := detectContentDir(); got != "content" {
		t.Errorf("dari root repo harus content, dapat %q", got)
	}
}

func TestLoadDotEnvTidakMenimpaEnvAsli(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, ".env.local")
	content := "SUDAH_ADA=dari-file\nBARU_DARI_FILE=nilai-baru\n# komentar\nQUOTED=\"dengan quote\"\n"
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("SUDAH_ADA", "dari-proses")

	LoadDotEnv(path)

	if got := os.Getenv("SUDAH_ADA"); got != "dari-proses" {
		t.Errorf("env proses harus menang, dapat %q", got)
	}
	if got := os.Getenv("BARU_DARI_FILE"); got != "nilai-baru" {
		t.Errorf("env baru harus termuat, dapat %q", got)
	}
	if got := os.Getenv("QUOTED"); got != "dengan quote" {
		t.Errorf("quote harus dilepas, dapat %q", got)
	}
}
