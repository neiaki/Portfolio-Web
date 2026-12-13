package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"ekiportfolio/backend/internal/ratelimit"
)

// contact adalah padanan src/app/api/contact/route.ts.
// Urutan pemeriksaan (413 → 415 → rate-limit → parse → validasi → 503 →
// upstream) dipertahankan persis supaya perilaku ke frontend identik.
func (s *Server) contact(w http.ResponseWriter, r *http.Request) {
	const maxBodyBytes = 16 * 1024

	// Content-Length yang sudah berlebih ditolak sebelum membaca body.
	if r.ContentLength > maxBodyBytes {
		writeJSONNoStore(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "Request body is too large"})
		// Tambahkan no-store seperti versi TS (jsonResponse selalu no-store).
		return
	}

	contentType := strings.TrimSpace(strings.Split(r.Header.Get("Content-Type"), ";")[0])
	if contentType != "application/json" {
		writeJSONNoStore(w, http.StatusUnsupportedMediaType, map[string]string{"error": "Content-Type must be application/json"})
		return
	}

	// Rate limit: 3 pesan per IP per 15 menit.
	ip := ratelimit.ClientIP(r)
	if !s.limiter.Allow("contact:"+ip, 3, 15*time.Minute) {
		writeJSONNoStore(w, http.StatusTooManyRequests, map[string]string{"error": "Too many requests. Please wait before trying again."})
		return
	}

	body, tooLarge, readErr := readBodyLimited(r, maxBodyBytes)
	if tooLarge {
		writeJSONNoStore(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "Request body is too large"})
		return
	}
	_ = readErr // body tak terbaca → dianggap invalid di bawah, seperti versi TS

	var decoded any
	validJSON := readErr == nil && json.Unmarshal(body, &decoded) == nil
	input, isObject := decoded.(map[string]any)
	if !validJSON || !isObject {
		writeJSONNoStore(w, http.StatusBadRequest, map[string]string{"error": "Invalid body"})
		return
	}

	name := strings.TrimSpace(asString(input["name"]))
	email := strings.ToLower(strings.TrimSpace(asString(input["email"])))
	message := strings.TrimSpace(asString(input["message"]))

	if name == "" || email == "" || message == "" {
		writeJSONNoStore(w, http.StatusBadRequest, map[string]string{"error": "Missing fields"})
		return
	}

	// Length limits — mencegah payload raksasa diteruskan ke Web3Forms/email.
	if utf8.RuneCountInString(name) > 100 || utf8.RuneCountInString(email) > 254 || utf8.RuneCountInString(message) > 5000 {
		writeJSONNoStore(w, http.StatusBadRequest, map[string]string{"error": "Input exceeds maximum length"})
		return
	}

	// Nama masuk ke subject email; cegah control character / header injection.
	if controlCharsRe.MatchString(name) {
		writeJSONNoStore(w, http.StatusBadRequest, map[string]string{"error": "Invalid name"})
		return
	}

	if !emailRe.MatchString(email) {
		writeJSONNoStore(w, http.StatusBadRequest, map[string]string{"error": "Invalid email address"})
		return
	}

	accessKey := s.cfg.Web3FormsAccessKey
	if accessKey == "" {
		writeJSONNoStore(w, http.StatusServiceUnavailable, map[string]string{"error": "Contact form not configured"})
		return
	}

	payload, _ := json.Marshal(map[string]string{
		"access_key": accessKey,
		"name":       name,
		"email":      email,
		"message":    message,
		"subject":    "Portfolio Contact from " + name,
	})

	ctx, cancel := withTimeout(r.Context(), 10*time.Second)
	defer cancel()
	status, respBody, err := s.doUpstream(ctx, http.MethodPost, s.web3FormsURL,
		map[string]string{"Content-Type": "application/json"}, payload)
	if err != nil || !is2xx(status) {
		writeJSONNoStore(w, http.StatusBadGateway, map[string]string{"error": "Submission failed"})
		return
	}
	var upstream struct {
		Success *bool `json:"success"`
	}
	_ = json.Unmarshal(respBody, &upstream)
	if upstream.Success == nil || !*upstream.Success {
		writeJSONNoStore(w, http.StatusBadGateway, map[string]string{"error": "Submission failed"})
		return
	}

	writeJSONNoStore(w, http.StatusOK, map[string]bool{"success": true})
}

var controlCharsRe = regexp.MustCompile("[\x00-\x1f\x7f]")
var emailRe = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)

// readBodyLimited membaca body dengan batas keras. tooLarge=true bila
// melebihi batas (satu byte ekstra dibaca untuk mendeteksi overflow).
func readBodyLimited(r *http.Request, limit int64) ([]byte, bool, error) {
	body, err := io.ReadAll(io.LimitReader(r.Body, limit+1))
	if err != nil {
		return nil, false, err
	}
	if int64(len(body)) > limit {
		return nil, true, nil
	}
	return body, false, nil
}

// asString mengonversi nilai JSON menjadi string; non-string menjadi "".
func asString(v any) string {
	if s, ok := v.(string); ok {
		return s
	}
	return ""
}
