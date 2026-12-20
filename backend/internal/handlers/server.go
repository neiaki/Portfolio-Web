// Package handlers berisi seluruh handler HTTP backend.
//
// REST API ini meniru 1:1 (shape JSON, status code, header, TTL cache)
// route-route yang sebelumnya ditulis di src/app/api/** (Next.js),
// supaya frontend tidak perlu berubah sama sekali: request browser tetap
// ke /api/* same-origin, lalu next.config.ts me-rewrite-nya ke Go.
package handlers

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"runtime/debug"
	"strings"
	"sync"
	"time"

	"ekiportfolio/backend/internal/blog"
	"ekiportfolio/backend/internal/cache"
	"ekiportfolio/backend/internal/config"
	"ekiportfolio/backend/internal/ratelimit"
	"ekiportfolio/backend/internal/supabase"
)

// Server memegang semua dependensi handler. Field-field *Base adalah
// base URL upstream eksternal; dibuat bisa diganti agar test dapat
// mengarahkan handler ke httptest server lokal.
type Server struct {
	cfg     config.Config
	supa    *supabase.Client
	cache   *cache.Cache
	limiter *ratelimit.Limiter
	blog    *blog.Store
	http    *http.Client

	// Base URL upstream (default = API publik asli).
	yahooBase          string
	githubAPIBase      string
	spotifyAccountBase string
	spotifyAPIBase     string
	wakaTimeBase       string
	devToBase          string
	mediumBase         string // template mengandung %s untuk username
	duolingoBase       string
	monkeytypeBase     string
	weatherBase        string
	coinGeckoBase      string
	fngBase            string
	fmpBase            string
	web3FormsURL       string
	openRouterBase     string

	// Cache token Spotify (umur ~1 jam dari Spotify; dipakai ulang
	// sampai 60 dtk sebelum kedaluwarsa agar poll 30 dtk tidak selalu
	// menembak endpoint token).
	tokenMu      sync.Mutex
	spotToken    string
	spotTokenFor string // refresh_token pemilik token (kunci cache)
	spotExpiry   time.Time
}

// New membuat Server dengan base URL upstream bawaan.
func New(cfg config.Config, supa *supabase.Client, c *cache.Cache, l *ratelimit.Limiter, b *blog.Store) *Server {
	transport := &http.Transport{
		// Connection reuse penting untuk endpoint market yang memanggil
		// puluhan upstream secara paralel.
		MaxIdleConns:        100,
		MaxIdleConnsPerHost: 20,
		IdleConnTimeout:     90 * time.Second,
	}
	return &Server{
		cfg:     cfg,
		supa:    supa,
		cache:   c,
		limiter: l,
		blog:    b,
		http:    &http.Client{Transport: transport, Timeout: 25 * time.Second},

		yahooBase:          "https://query1.finance.yahoo.com",
		githubAPIBase:      "https://api.github.com",
		spotifyAccountBase: "https://accounts.spotify.com",
		spotifyAPIBase:     "https://api.spotify.com",
		wakaTimeBase:       "https://wakatime.com",
		devToBase:          "https://dev.to",
		mediumBase:         "https://medium.com/feed/@%s",
		duolingoBase:       "https://www.duolingo.com/2017-06-30",
		monkeytypeBase:     "https://api.monkeytype.com",
		weatherBase:        "https://wttr.in",
		coinGeckoBase:      "https://api.coingecko.com",
		fngBase:            "https://api.alternative.me",
		fmpBase:            "https://financialmodelingprep.com",
		web3FormsURL:       "https://api.web3forms.com/submit",
		openRouterBase:     "https://openrouter.ai",
	}
}

// Mux mendaftarkan semua route. Pola Go 1.22+ ("GET /path", "{slug}")
// membuat method yang salah otomatis dibalas 405 oleh ServeMux.
func (s *Server) Mux() http.Handler {
	mux := http.NewServeMux()

	// Berkas statis publik dari FILES_DIR (/files/certificates/<kunci>,
	// /files/projects/<kunci>) — pengganti bucket Supabase Storage.
	mux.HandleFunc("GET /files/{path...}", s.files)

	// Liveness probe untuk Docker/Coolify healthcheck.
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	mux.HandleFunc("POST /api/contact", s.contact)
	mux.HandleFunc("GET /api/views/{slug}", s.getViews)
	mux.HandleFunc("POST /api/views/{slug}", s.postViews)
	mux.HandleFunc("GET /api/profile", s.profile)
	mux.HandleFunc("GET /api/posts", s.posts)
	mux.HandleFunc("GET /api/now-reading", s.nowReading)

	// Endpoint data baru (versi TS membacanya langsung di Server Component
	// lewat lib/data.ts; di Go versi ini diekspos sebagai API resmi).
	mux.HandleFunc("GET /api/projects", s.projects)
	mux.HandleFunc("GET /api/projects/{slug}", s.projectBySlug)
	mux.HandleFunc("GET /api/certificates", s.certificates)
	mux.HandleFunc("GET /api/github", s.githubProjects)

	// Widget & integrasi eksternal.
	mux.HandleFunc("GET /api/brilliant", s.brilliant)
	mux.HandleFunc("GET /api/devto", s.devto)
	mux.HandleFunc("GET /api/duolingo", s.duolingo)
	mux.HandleFunc("GET /api/medium", s.medium)
	mux.HandleFunc("GET /api/monkeytype", s.monkeytype)
	mux.HandleFunc("GET /api/weather", s.weather)
	mux.HandleFunc("GET /api/wakatime", s.wakatime)
	mux.HandleFunc("GET /api/spotify", s.spotify)
	mux.HandleFunc("GET /api/router-usage", s.routerUsage)

	// Market.
	mux.HandleFunc("GET /api/market/us", s.marketUS)
	mux.HandleFunc("GET /api/market/id", s.marketID)
	mux.HandleFunc("GET /api/market/global", s.marketGlobal)
	mux.HandleFunc("GET /api/market/rates", s.marketRates)
	mux.HandleFunc("GET /api/market/forex", s.marketForex)
	mux.HandleFunc("GET /api/market/commodities", s.marketCommodities)
	mux.HandleFunc("GET /api/market/crypto", s.marketCrypto)
	mux.HandleFunc("GET /api/market/etf", s.marketETF)

	return s.middleware(mux)
}

// middleware membungkus mux dengan: security header dasar, CORS bila
// dikonfigurasi, dan logging satu baris per request.
func (s *Server) middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()

		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")

		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		// HSTS selalu dipasang: di belakang Next (rewrite) respons ini
		// mencapai browser publik lewat HTTPS sehingga header dihormati;
		// di HTTP polos browser mengabaikannya. Sebelumnya hanya bila
		// TLS langsung — API lewat rewrite jadi tanpa HSTS.
		h.Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")

		// Normalisasi trailing slash (308) agar Go langsung konsisten
		// dengan perilaku Next yang tidak 404 untuk /api/posts/ dkk.
		if r.URL.Path != "/" && strings.HasSuffix(r.URL.Path, "/") {
			target := strings.TrimSuffix(r.URL.Path, "/")
			if r.URL.RawQuery != "" {
				target += "?" + r.URL.RawQuery
			}
			// 308 adalah permanen dan secara default heuristically
			// cacheable — samakan dengan default no-store mux: redirect
			// ini jalur middleware awal (sebelum statusRecorder), jadi
			// header harus dipasang manual di sini.
			h.Set("Cache-Control", "no-store")
			http.Redirect(w, r, target, http.StatusPermanentRedirect)
			return
		}

		s.applyCORS(w, r)
		if r.Method == http.MethodOptions && s.corsOriginAllowed(r.Header.Get("Origin")) {
			h.Set("Cache-Control", "no-store")
			w.WriteHeader(http.StatusNoContent)
			return
		}

		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		var outWriter http.ResponseWriter = rec
		var gzw *gzipResponseWriter
		// /files/ dilewati: berkas (PDF/gambar) umumnya sudah terkompresi,
		// dan gzip akan merusak semantik respons Range penampil PDF.
		if r.Method == http.MethodGet && !strings.HasPrefix(r.URL.Path, "/files/") && strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
			gz := gzip.NewWriter(rec)
			gzw = &gzipResponseWriter{ResponseWriter: rec, gz: gz}
			outWriter = gzw
			defer gzw.Close()
		}
		// Recover sebagai jaring pengaman terakhir: panic di handler mana
		// pun menjadi 500 JSON, bukan koneksi putus tanpa respons.
		func() {
			defer func() {
				if recErr := recover(); recErr != nil {
					// Buang buffer gzip yang belum terkirim: tanpa ini, Close()
					// yang ter-defer akan men-flush sisa parsial SETELAH body
					// 500 dari recover dan mengkorup respons.
					if gzw != nil {
						gzw.Discard()
					}
					log.Printf("PANIC %s %s: %v\n%s", r.Method, r.URL.Path, recErr, debug.Stack())
					if !rec.wrote {
						writeBytes(rec, http.StatusInternalServerError, []byte(`{"error":true}`), noStore)
					}
				}
			}()
			next.ServeHTTP(outWriter, r)
		}()

		if r.URL.Path != "/healthz" {
			log.Printf("%s %s → %d (%s)", r.Method, r.URL.Path, rec.status, time.Since(start).Round(time.Millisecond))
		}
	})
}

func (s *Server) corsOriginAllowed(origin string) bool {
	if origin == "" || len(s.cfg.CORSAllowedOrigins) == 0 {
		return false
	}
	for _, o := range s.cfg.CORSAllowedOrigins {
		if o == "*" || o == origin {
			return true
		}
	}
	return false
}

func (s *Server) applyCORS(w http.ResponseWriter, r *http.Request) {
	origin := r.Header.Get("Origin")
	if !s.corsOriginAllowed(origin) {
		return
	}
	h := w.Header()
	h.Set("Access-Control-Allow-Origin", origin)
	h.Set("Vary", "Origin")
	h.Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	h.Set("Access-Control-Allow-Headers", "Content-Type")
	h.Set("Access-Control-Max-Age", "86400")
}

// statusRecorder mengingat status code untuk logging.
type statusRecorder struct {
	http.ResponseWriter
	status int
	wrote  bool
}

func (r *statusRecorder) WriteHeader(code int) {
	// Default no-store untuk respons yang tidak memasang Cache-Control
	// sendiri (404/405 default mux Go, dsb.) — tanpa header, respons
	// semacam itu heuristically cacheable oleh shared cache. Handler yang
	// memang memasang header publik sudah menaruhnya di map sebelum
	// WriteHeader, jadi tidak tertimpa.
	if r.Header().Get("Cache-Control") == "" {
		r.Header().Set("Cache-Control", "no-store")
	}
	r.status = code
	r.wrote = true
	r.ResponseWriter.WriteHeader(code)
}

// gzipResponseWriter menahan body kecil (<500B) sebagai plain — kompresi
// payload mungil (spotify 38B) justru membengkakkannya. Keputusan diambil
// setelah 500 byte pertama terkumpul atau stream ditutup.
type gzipResponseWriter struct {
	http.ResponseWriter
	gz          *gzip.Writer
	buf         []byte
	status      int
	decided     bool
	gzipped     bool
	wroteHeader bool
	discarded   bool
	closed      bool
}

// Discard membuang buffer yang belum ter-decide (dipakai jalur panic).
// Bila keputusan gzip SUDAH ter-commit (mulai menulis ≥500B: header status
// dan header gzip terlanjur terkirim ke client), status tidak bisa lagi
// diubah menjadi 500 — Discard menutup stream gzip dengan benar (trailer
// ditulis) sehingga client menerima body gzip yang VALID walau JSON-nya
// terpotong, bukan "unexpected EOF" di level transport.
func (g *gzipResponseWriter) Discard() {
	g.discarded = true
	g.buf = nil
	if g.decided && g.gzipped && !g.closed {
		g.closed = true
		_ = g.gz.Close()
	}
}

func (g *gzipResponseWriter) decide() {
	if g.decided {
		return
	}
	g.decided = true
	h := g.ResponseWriter.Header()
	h.Add("Vary", "Accept-Encoding")
	if len(g.buf) >= 500 {
		g.gzipped = true
		h.Set("Content-Encoding", "gzip")
		h.Del("Content-Length")
	}
	code := g.status
	if code == 0 {
		code = http.StatusOK
	}
	g.wroteHeader = true
	g.ResponseWriter.WriteHeader(code)
	if g.gzipped && len(g.buf) > 0 {
		_, _ = g.gz.Write(g.buf)
	} else if len(g.buf) > 0 {
		_, _ = g.ResponseWriter.Write(g.buf)
	}
	g.buf = nil
}

func (g *gzipResponseWriter) WriteHeader(code int) {
	if !g.decided {
		g.status = code
		return
	}
	g.ResponseWriter.WriteHeader(code)
}

func (g *gzipResponseWriter) Write(b []byte) (int, error) {
	if !g.decided {
		g.buf = append(g.buf, b...)
		if len(g.buf) >= 500 {
			g.decide()
		}
		return len(b), nil
	}
	if g.gzipped {
		return g.gz.Write(b)
	}
	return g.ResponseWriter.Write(b)
}

// Close menyelesaikan stream: putuskan nasib buffer yang tertahan lalu
// tutup writer gzip bila dipakai.
func (g *gzipResponseWriter) Close() error {
	if g.discarded {
		return nil
	}
	if !g.decided {
		g.decide()
	}
	if g.gzipped {
		if g.closed {
			return nil
		}
		g.closed = true
		return g.gz.Close()
	}
	return nil
}

func (r *statusRecorder) Write(b []byte) (int, error) {
	if !r.wrote {
		// Write pertama tanpa WriteHeader eksplisit = 200 implisit;
		// beri default no-store yang sama sebelum header terkirim.
		if r.Header().Get("Cache-Control") == "" {
			r.Header().Set("Cache-Control", "no-store")
		}
		r.wrote = true
	}
	return r.ResponseWriter.Write(b)
}

// ---- Helper menulis respons ----

// writeJSON menulis value sebagai JSON. Kegagalan marshal (seharusnya
// tidak terjadi) dibalas 500 generik.
func writeJSON(w http.ResponseWriter, status int, v any) {
	// Default aman: respons JSON tanpa header eksplisit adalah no-store,
	// bukan cacheable secara heuristik oleh shared cache mana pun.
	if w.Header().Get("Cache-Control") == "" {
		w.Header().Set("Cache-Control", "no-store")
	}
	body, err := marshalJSON(v)
	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte(`{"error":"internal error"}`))
		return
	}
	writeBytes(w, status, body, nil)
}

// writeBytes menulis byte JSON mentah (dari cache/upstream) apa adanya.
func writeBytes(w http.ResponseWriter, status int, body []byte, extraHeaders map[string]string) {
	h := w.Header()
	h.Set("Content-Type", "application/json")
	for k, v := range extraHeaders {
		h.Set(k, v)
	}
	w.WriteHeader(status)
	_, _ = w.Write(body)
}

func marshalJSON(v any) ([]byte, error) {
	// SetEscapeHTML default Go meng-escape <, >, & — aman untuk JSON API.
	return json.Marshal(v)
}

// noStore adalah header yang dipakai endpoint dinamis versi TS.
var noStore = map[string]string{"Cache-Control": "no-store"}

// publicCacheHeaders untuk endpoint GET publik: browser selalu revalidasi
// (max-age=0), CDN/shared cache boleh menyimpan selama TTL server-nya
// (s-maxage) dengan stale-while-revalidate 2×TTL. Sebelumnya header ini
// absen sehingga browser/CDN tidak bisa reuse respons sama sekali.
func publicCacheHeaders(ttlSeconds int) map[string]string {
	return map[string]string{
		"Cache-Control": fmt.Sprintf("public, max-age=0, s-maxage=%d, stale-while-revalidate=%d", ttlSeconds, ttlSeconds*2),
	}
}

// writeJSONNoStore menulis JSON dengan Cache-Control: no-store
// (semua respons /api/contact dan /api/views/[slug] versi TS begitu).
// mustJSON marshal tanpa error path (untuk payload fallback yang pasti valid).
func mustJSON(v any) []byte {
	body, _ := json.Marshal(v)
	return body
}

func writeJSONNoStore(w http.ResponseWriter, status int, v any) {
	body, err := marshalJSON(v)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]bool{"error": true})
		return
	}
	writeBytes(w, status, body, noStore)
}

// withTimeout membungkus context dengan timeout per-panggilan upstream.
func withTimeout(ctx context.Context, d time.Duration) (context.Context, context.CancelFunc) {
	return context.WithTimeout(ctx, d)
}

// doUpstream menjalankan request HTTP ke upstream dan mengembalikan
// status + body (body dibatasi 10 MiB). Error transport dikembalikan
// sebagai err; status non-2xx BUKAN error di sini — pemanggil yang
// memutuskan (meniru fetch() versi TS yang tidak throw karena status).
func (s *Server) doUpstream(ctx context.Context, method, url string, headers map[string]string, body []byte) (int, []byte, error) {
	var reader io.Reader
	if body != nil {
		reader = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, url, reader)
	if err != nil {
		return 0, nil, err
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}

	resp, err := s.http.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer resp.Body.Close()

	out, err := io.ReadAll(io.LimitReader(resp.Body, 10<<20))
	if err != nil {
		return 0, nil, err
	}
	return resp.StatusCode, out, nil
}

// getJSON melakukan GET + decode JSON. Status non-2xx dianggap error.
func (s *Server) getJSON(ctx context.Context, url string, headers map[string]string, timeout time.Duration, out any) error {
	ctx, cancel := withTimeout(ctx, timeout)
	defer cancel()

	status, body, err := s.doUpstream(ctx, http.MethodGet, url, headers, nil)
	if err != nil {
		return err
	}
	if status < 200 || status >= 300 {
		return fmt.Errorf("GET %s → HTTP %d", url, status)
	}
	if err := json.Unmarshal(body, out); err != nil {
		return fmt.Errorf("decode JSON dari %s: %w", url, err)
	}
	return nil
}

// cached adalah jalan pintas: ambil dari cache (memory/DB) atau hitung
// sekali lalu simpan. fn boleh mengembalikan error untuk menandakan
// "jangan cache hasil ini" (handler lalu menulis fallback-nya sendiri).
func (s *Server) cached(ctx context.Context, key string, ttl time.Duration, fn func(context.Context) ([]byte, error)) ([]byte, error) {
	return s.cache.Fetch(ctx, key, ttl, fn)
}

// negHit memeriksa negative-cache 30 dtk untuk key: upstream baru saja
// gagal, jadi handler langsung menyajikan fallback-nya tanpa membayar
// timeout upstream lagi di setiap request selama jendela ini.
func (s *Server) negHit(ctx context.Context, key string) bool {
	// Memory-only: penanda neg hanya ditulis via SetMemory (markNeg), tidak
	// pernah ke DB persisten — Get biasa akan query api_cache tiap miss.
	_, ok := s.cache.GetMemory(key + ":neg")
	return ok
}

// markNeg menandai kegagalan upstream selama 30 dtk. Error yang BARE
// context.Canceled/DeadlineExceeded berasal dari ctx milik follower yang
// berhenti menunggu (cache.Fetch mengembalikan ctx.Err() apa adanya) —
// itu bukan kegagalan upstream, jadi tidak boleh mengunci fallback —
// apalagi menimpa cache sukses. Error upstream yang membungkus timeout
// (mis. "GET …: context deadline exceeded") tetap menandai neg.
func (s *Server) markNeg(key string, err error) {
	if err == context.Canceled || err == context.DeadlineExceeded {
		return
	}
	s.cache.SetMemory(key+":neg", []byte("1"), 30*time.Second)
}

func is2xx(status int) bool { return status >= 200 && status < 300 }
