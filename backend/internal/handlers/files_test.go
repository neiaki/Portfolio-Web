package handlers

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"ekiportfolio/backend/internal/config"
)

// newFilesServer membuat server dengan FILES_DIR menunjuk folder uji.
func newFilesServer(t *testing.T, filesDir string) *Server {
	t.Helper()
	cfg := config.Config{ContentDir: t.TempDir(), FilesDir: filesDir}
	return newTestServer(t, cfg)
}

func TestFilesSajikanBerkasAda(t *testing.T) {
	root := t.TempDir()
	isi := "%PDF-1.4 berkas sertifikat uji"
	writeFile(t, filepath.Join(root, "certificates", "sertifikat.pdf"), isi)

	srv := newFilesServer(t, root)
	rec := do(t, srv, http.MethodGet, "/files/certificates/sertifikat.pdf", nil, nil)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", rec.Code, rec.Body.String())
	}
	if rec.Body.String() != isi {
		t.Errorf("body = %q, want %q", rec.Body.String(), isi)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/pdf" {
		t.Errorf("Content-Type = %q, want application/pdf", ct)
	}
	if cc := rec.Header().Get("Cache-Control"); !strings.Contains(cc, "public") || !strings.Contains(cc, "max-age=") {
		t.Errorf("Cache-Control = %q, want publik dengan max-age", cc)
	}
}

func TestFilesBerkasTidakAda404(t *testing.T) {
	root := t.TempDir()
	srv := newFilesServer(t, root)

	rec := do(t, srv, http.MethodGet, "/files/projects/hilang.jpg", nil, nil)
	if rec.Code != http.StatusNotFound {
		t.Errorf("status = %d, want 404", rec.Code)
	}
}

func TestFilesTraversalTidakKeluarRoot(t *testing.T) {
	base := t.TempDir()
	root := filepath.Join(base, "files")
	writeFile(t, filepath.Join(root, "certificates", "ada.txt"), "berkas publik")
	secret := filepath.Join(base, "secret.txt")
	writeFile(t, secret, "RAHASIA-DI-LUAR-ROOT")

	srv := newFilesServer(t, root)

	// Vektor 1: segmen ter-encode yang setelah decode menjadi "../".
	rec := do(t, srv, http.MethodGet, "/files/certificates/..%2f..%2fsecret.txt", nil, nil)
	if rec.Code == http.StatusOK || strings.Contains(rec.Body.String(), "RAHASIA") {
		t.Errorf("traversal encoded lolos: status=%d body=%q", rec.Code, rec.Body.String())
	}

	// Vektor 2: symlink di dalam root yang menunjuk keluar root.
	link := filepath.Join(root, "certificates", "link.txt")
	if err := os.Symlink(secret, link); err == nil {
		rec := do(t, srv, http.MethodGet, "/files/certificates/link.txt", nil, nil)
		if rec.Code == http.StatusOK || strings.Contains(rec.Body.String(), "RAHASIA") {
			t.Errorf("traversal lewat symlink lolos: status=%d body=%q", rec.Code, rec.Body.String())
		}
	}

	// Kontrol: berkas di dalam root tetap tersaji.
	rec = do(t, srv, http.MethodGet, "/files/certificates/ada.txt", nil, nil)
	if rec.Code != http.StatusOK || rec.Body.String() != "berkas publik" {
		t.Errorf("berkas sah terganggu: status=%d body=%q", rec.Code, rec.Body.String())
	}
}

func TestFilesRootBelumAda404(t *testing.T) {
	srv := newFilesServer(t, filepath.Join(t.TempDir(), "belum-dibuat"))
	rec := do(t, srv, http.MethodGet, "/files/projects/apapun.jpg", nil, nil)
	if rec.Code != http.StatusNotFound {
		t.Errorf("status = %d, want 404", rec.Code)
	}
}
