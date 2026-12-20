package handlers

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
)

// Handler berkas statis untuk /files/<bucket>/<kunci>.
//
// Folder yang dilayani adalah isi FILES_DIR (default "files" relatif
// terhadap working directory proses), dengan dua subfolder bucket:
// certificates/ dan projects/. Kunci berkas boleh mengandung subfolder
// tambahan. Handler ini read-only dan publik — sama seperti bucket
// Supabase Storage yang bersifat public sebelumnya.
//
// Perlindungan path traversal dilakukan dua lapis: path dibersihkan
// secara leksikal lalu dipastikan tetap di bawah root, dan symlink di
// dalam root tidak boleh menunjuk keluar root.
func (s *Server) files(w http.ResponseWriter, r *http.Request) {
	root := s.cfg.FilesDir
	if root == "" {
		root = "files"
	}

	rootReal, err := filepath.EvalSymlinks(root)
	if err != nil {
		// Root belum dibuat (dev lokal tanpa folder berkas) — semua
		// berkas dianggap tidak ada.
		http.NotFound(w, r)
		return
	}

	rel := r.PathValue("path")
	if rel == "" {
		http.NotFound(w, r)
		return
	}

	// path.Clean pada path berakar "/" membuang semua ".." yang mau
	// keluar: "certificates/../../secret" menjadi "/secret" di dalam
	// root, bukan berkas di luar root.
	cleaned := strings.TrimPrefix(path.Clean("/"+rel), "/")
	target := filepath.Join(rootReal, filepath.FromSlash(cleaned))
	if target != rootReal && !strings.HasPrefix(target, rootReal+string(filepath.Separator)) {
		http.NotFound(w, r)
		return
	}

	info, err := os.Stat(target)
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}

	// Lapis kedua: symlink di sepanjang path tidak boleh keluar root.
	targetReal, err := filepath.EvalSymlinks(target)
	if err != nil || (targetReal != rootReal && !strings.HasPrefix(targetReal, rootReal+string(filepath.Separator))) {
		http.NotFound(w, r)
		return
	}

	f, err := os.Open(targetReal)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()

	// Berkas publik ini dibuka sebagai navigasi top-level (PDF sertifikat,
	// gambar). CSP API JSON ("default-src 'none'") tidak berlaku untuk
	// dokumen PDF dan bisa memblokir penampil PDF browser, jadi lepas
	// khusus route berkas; nosniff dari middleware tetap dipertahankan.
	w.Header().Del("Content-Security-Policy")
	w.Header().Del("X-Frame-Options")
	// Cache publik moderat: kunci berkas konten relatif stabil, tetapi
	// berkas yang diganti pada kunci yang sama terlihat dalam 1 jam.
	w.Header().Set("Cache-Control", "public, max-age=3600")

	// ServeContent mengatur Content-Type dari ekstensi (fallback sniffing
	// isi) serta menangani request Range yang dipakai penampil PDF.
	http.ServeContent(w, r, info.Name(), info.ModTime(), f)
}
