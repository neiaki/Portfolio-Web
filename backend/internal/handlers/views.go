package handlers

import (
	"net/http"
	"regexp"
	"time"
)

// viewsResponse adalah bentuk tetap endpoint views: {views, configured}.
type viewsResponse struct {
	Views      int64 `json:"views"`
	Configured bool  `json:"configured"`
	Error      bool  `json:"error,omitempty"`
}

var slugViewsRe = regexp.MustCompile(`^[a-z0-9-]{1,100}$`)

// publishedPost memeriksa slug valid DAN artikelnya ada + published.
// blog nil (folder content tidak terpasang) dianggap tidak ada artikel.
func (s *Server) publishedPost(slug string) bool {
	if s.blog == nil {
		return false
	}
	post, ok := s.blog.Get(slug)
	return ok && post.Published
}

func (s *Server) supabaseConfigured() bool {
	return s.supa != nil && s.supa.Configured()
}

func (s *Server) supabaseAdminConfigured() bool {
	return s.supa != nil && s.supa.AdminConfigured()
}

// readViews membaca jumlah view saat ini; error → (0,false).
func (s *Server) readViews(r *http.Request, slug string) (int64, bool) {
	v, found, err := s.supa.PostViews(r.Context(), slug)
	if err != nil {
		return 0, false
	}
	_ = found // slug belum pernah tercatat = 0 view, bukan error
	return v, true
}

// getViews — padanan GET /api/views/[slug].
func (s *Server) getViews(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	if !slugViewsRe.MatchString(slug) {
		writeBytes(w, http.StatusBadRequest, []byte(`{"views":0,"configured":false}`), noStore)
		return
	}
	// Hilang = 404 — termasuk slug valid tapi artikelnya draft/tidak ada.
	if !s.publishedPost(slug) {
		writeBytes(w, http.StatusNotFound, []byte(`{"views":0,"configured":false}`), noStore)
		return
	}
	if !s.supabaseConfigured() {
		writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: 0, Configured: false})
		return
	}
	if v, ok := s.readViews(r, slug); ok {
		writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: v, Configured: true})
		return
	}
	writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: 0, Configured: false, Error: true})
}

// postViews — padanan POST /api/views/[slug]. Increment hanya lewat
// service role (RPC sudah dicabut dari anon di migration 004).
// Rate limit: 1 increment per IP per slug per 10 menit; bila kena limit
// jumlah saat ini tetap dikembalikan agar UI tidak reset ke 0.
func (s *Server) postViews(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	if !slugViewsRe.MatchString(slug) {
		writeBytes(w, http.StatusBadRequest, []byte(`{"views":0,"configured":false}`), noStore)
		return
	}
	if !s.publishedPost(slug) {
		writeBytes(w, http.StatusNotFound, []byte(`{"views":0,"configured":false}`), noStore)
		return
	}

	if !s.supabaseAdminConfigured() {
		// Tanpa service role tidak bisa increment → kembalikan count saat ini.
		if !s.supabaseConfigured() {
			writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: 0, Configured: false})
			return
		}
		if v, ok := s.readViews(r, slug); ok {
			writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: v, Configured: true})
			return
		}
		writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: 0, Configured: false, Error: true})
		return
	}

	ip := s.limiter.ClientIP(r)
	if !s.limiter.Allow("views:"+ip+":"+slug, 1, 10*time.Minute) {
		if v, ok := s.readViews(r, slug); ok {
			writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: v, Configured: true})
			return
		}
		writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: 0, Configured: false, Error: true})
		return
	}

	v, err := s.supa.IncrementViews(r.Context(), slug)
	if err != nil {
		writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: 0, Configured: false, Error: true})
		return
	}
	writeJSONNoStore(w, http.StatusOK, viewsResponse{Views: v, Configured: true})
}
