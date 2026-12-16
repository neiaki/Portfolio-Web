package handlers

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"

	"ekiportfolio/backend/internal/config"
)

// ---------------------------------------------------------------------
// brilliant
// ---------------------------------------------------------------------

func brilliantServer(parts map[string]string) *Server {
	return nil // diganti di bawah per-test via newTestServer + ubah cfg
}

func TestBrilliantValidDanHeaderCache(t *testing.T) {
	srv := newTestServer(t, config.Config{
		BrilliantStreak: "42", BrilliantTotalXP: "12500", BrilliantLessonsCompleted: "87",
		BrilliantCoursesJSON: `[{"title":"Computer Science","progress":65}]`,
	})
	rec := do(t, srv, http.MethodGet, "/api/brilliant", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("status %d body=%s", rec.Code, rec.Body.String())
	}
	if cc := rec.Header().Get("Cache-Control"); !strings.Contains(cc, "s-maxage=300") {
		t.Errorf("header cache brilliant salah: %q", cc)
	}
	got := decodeJSON[map[string]any](t, rec)
	if got["streak"] != float64(42) || got["totalXp"] != float64(12500) {
		t.Errorf("isi brilliant salah: %v", got)
	}
}

func TestBrilliantInvalid503(t *testing.T) {
	cases := []config.Config{
		{BrilliantStreak: "abc", BrilliantTotalXP: "1", BrilliantLessonsCompleted: "1", BrilliantCoursesJSON: `[]`},
		{BrilliantStreak: "10.5", BrilliantTotalXP: "1", BrilliantLessonsCompleted: "1", BrilliantCoursesJSON: `[]`},
		{BrilliantStreak: "10", BrilliantTotalXP: "1", BrilliantLessonsCompleted: "1", BrilliantCoursesJSON: `[{"title":"X","progress":150}]`},
		{BrilliantStreak: "10", BrilliantTotalXP: "1", BrilliantLessonsCompleted: "1", BrilliantCoursesJSON: `[{"title":"X","progress":50},{"invalid":true}]`},
		{},
	}
	for i, cfg := range cases {
		srv := newTestServer(t, cfg)
		rec := do(t, srv, http.MethodGet, "/api/brilliant", nil, nil)
		if rec.Code != 503 {
			t.Errorf("kasus %d harus 503, dapat %d %s", i, rec.Code, rec.Body.String())
		}
		if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
			t.Errorf("kasus %d error harus no-store, dapat %q", i, cc)
		}
	}
	_ = brilliantServer
}

// ---------------------------------------------------------------------
// spotify
// ---------------------------------------------------------------------

func spotifyMock(t *testing.T, playing bool) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.HasSuffix(r.URL.Path, "/api/token"):
			wantAuth := "Basic " + base64.StdEncoding.EncodeToString([]byte("cid:secret"))
			if r.Header.Get("Authorization") != wantAuth {
				http.Error(w, "auth salah", 401)
				return
			}
			if err := r.ParseForm(); err != nil || r.Form.Get("grant_type") != "refresh_token" || r.Form.Get("refresh_token") != "refresh123" {
				http.Error(w, "form salah", 400)
				return
			}
			_, _ = w.Write([]byte(`{"access_token":"tok123"}`))
		case strings.Contains(r.URL.Path, "currently-playing"):
			if !playing {
				w.WriteHeader(204)
				return
			}
			_, _ = w.Write([]byte(`{"is_playing":true,"progress_ms":1234,"item":{"name":"Lagu","duration_ms":200000,"artists":[{"name":"A"},{"name":"B"}],"album":{"name":"Alb","images":[{"url":"https://img/cover.jpg"}]},"external_urls":{"spotify":"https://open.spotify.com/track/1"}}}`))
		case strings.Contains(r.URL.Path, "recently-played"):
			_, _ = w.Write([]byte(`{"items":[{"track":{"name":"Lagu Lama","duration_ms":180000,"artists":[{"name":"C"}],"album":{"name":"Alb Lama","images":[{"url":"https://img/old.jpg"}]},"external_urls":{"spotify":"https://open.spotify.com/track/2"}}}]}`))
		default:
			http.NotFound(w, r)
		}
	}))
}

func spotifyCfg() config.Config {
	return config.Config{SpotifyClientID: "cid", SpotifyClientSecret: "secret", SpotifyRefreshToken: "refresh123"}
}

// Token sukses tapi recently-played gagal jaringan SETELAH
// currently-playing kosong (204): tetap upstream_error jujur,
// bukan configured:true kosong.
func TestSpotifyRecentJaringanGagalUpstreamError(t *testing.T) {
	tokenMock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"access_token":"tok123","expires_in":3600}`))
	}))
	defer tokenMock.Close()
	apiMock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.Contains(r.URL.Path, "currently-playing") {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if hj, ok := w.(http.Hijacker); ok {
			conn, _, _ := hj.Hijack()
			_ = conn.Close()
			return
		}
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer apiMock.Close()

	srv := newTestServer(t, spotifyCfg())
	srv.spotifyAccountBase = tokenMock.URL
	srv.spotifyAPIBase = apiMock.URL

	rec := do(t, srv, http.MethodGet, "/api/spotify", nil, nil)
	if rec.Code != http.StatusOK || rec.Body.String() != `{"isPlaying":false,"configured":false,"reason":"upstream_error"}` {
		t.Fatalf("recent jaringan gagal harus upstream_error jujur, dapat %d %s", rec.Code, rec.Body.String())
	}
}

func TestSpotifySedangDiputar(t *testing.T) {
	mock := spotifyMock(t, true)
	defer mock.Close()
	srv := newTestServer(t, spotifyCfg())
	srv.spotifyAccountBase = mock.URL
	srv.spotifyAPIBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/spotify", nil, nil)
	got := decodeJSON[spotifyResponse](t, rec)
	if !got.IsPlaying || !got.Configured || got.Title != "Lagu" || got.Artist != "A, B" {
		t.Fatalf("spotify playing salah: %+v", got)
	}
	if got.Progress == nil || *got.Progress != 1234 || got.Duration == nil || *got.Duration != 200000 {
		t.Errorf("progress/duration salah: %+v", got)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("spotify harus no-store, dapat %q", cc)
	}
}

// Neg-cache spotify: kegagalan token upstream tidak boleh dibayar ulang di
// setiap request — request kedua dalam jendela 30 dtk langsung menyajikan
// fallback tanpa menyentuh upstream (temuan P2 performa wave-15).
func TestSpotifyNegCacheSaatTokenGagal(t *testing.T) {
	var tokenCalls atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/api/token") {
			tokenCalls.Add(1)
		}
		http.Error(w, "upstream mati", http.StatusInternalServerError)
	}))
	defer mock.Close()
	srv := newTestServer(t, spotifyCfg())
	srv.spotifyAccountBase = mock.URL
	srv.spotifyAPIBase = mock.URL

	var last *httptest.ResponseRecorder
	for i := 0; i < 2; i++ {
		rec := do(t, srv, http.MethodGet, "/api/spotify", nil, nil)
		last = rec
		if rec.Code != http.StatusOK || rec.Body.String() != `{"isPlaying":false,"configured":false,"reason":"upstream_error"}` {
			t.Fatalf("request %d: harus fallback persis configured:false, dapat %d %s", i, rec.Code, rec.Body.String())
		}
	}
	if cc := last.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("fallback neg-cache spotify harus no-store, dapat %q", cc)
	}
	if got := tokenCalls.Load(); got != 1 {
		t.Errorf("token upstream harus dipanggil sekali (neg-cache), dapat %d", got)
	}
}

// Cache token Spotify: panggilan kedua memakai token yang sama
// tanpa menembak endpoint token lagi; refresh token berbeda harus
// refetch (spotTokenFor adalah kunci cache).
func TestSpotifyTokenDiCache(t *testing.T) {
	var tokenCalls atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		tokenCalls.Add(1)
		_, _ = w.Write([]byte(`{"access_token":"tok123","expires_in":3600}`))
	}))
	defer mock.Close()

	srv := newTestServer(t, spotifyCfg())
	srv.spotifyAccountBase = mock.URL

	for i := 0; i < 2; i++ {
		tok, err := srv.spotifyAccessToken(context.Background(), "cid", "secret", "refresh123")
		if err != nil || tok != "tok123" {
			t.Fatalf("panggilan %d: token salah: %q err=%v", i, tok, err)
		}
	}
	if got := tokenCalls.Load(); got != 1 {
		t.Errorf("token harus di-cache: endpoint token dipanggil %d kali untuk 2 panggilan", got)
	}

	if _, err := srv.spotifyAccessToken(context.Background(), "cid", "secret", "refresh-lain"); err != nil {
		t.Fatalf("refresh token lain harus refetch: %v", err)
	}
	if got := tokenCalls.Load(); got != 2 {
		t.Errorf("ganti refresh token harus refetch, total panggilan %d", got)
	}
}

// expires_in ≤60 (tak masuk akal dari Spotify): token tidak boleh
// di-cache — logika lama mengubahnya menjadi cache 3600 dtk.
func TestSpotifyTokenExpiryPendekTidakDiCache(t *testing.T) {
	var tokenCalls atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		tokenCalls.Add(1)
		_, _ = w.Write([]byte(`{"access_token":"tok123","expires_in":30}`))
	}))
	defer mock.Close()

	srv := newTestServer(t, spotifyCfg())
	srv.spotifyAccountBase = mock.URL

	for i := 0; i < 2; i++ {
		if _, err := srv.spotifyAccessToken(context.Background(), "cid", "secret", "refresh123"); err != nil {
			t.Fatalf("panggilan %d: %v", i, err)
		}
	}
	if got := tokenCalls.Load(); got != 2 {
		t.Errorf("expires_in pendek tidak boleh di-cache, panggilan %d", got)
	}
}

// Cabang track TS selalu menyertakan kunci track — termasuk saat
// title/artist upstream kosong. includeTrack menjaga itu di Go.
func TestSpotifyKunciTrackSaatJudulKosong(t *testing.T) {
	resp := spotifyResponse{IsPlaying: true, Configured: true, includeProgress: true, includeTrack: true}
	body, err := resp.MarshalJSON()
	if err != nil {
		t.Fatal(err)
	}
	var m map[string]any
	if err := json.Unmarshal(body, &m); err != nil {
		t.Fatal(err)
	}
	for _, k := range []string{"title", "artist", "album", "albumArt", "songUrl"} {
		if _, ok := m[k]; !ok {
			t.Errorf("kunci %q hilang dari cabang track: %s", k, body)
		}
	}
	// Nilai: title/artist kosong mempertahankan "" (bukan hilang/null),
	// albumArt null eksplisit saat kosong — persis cabang TS.
	if m["title"] != "" || m["artist"] != "" {
		t.Errorf("title/artist kosong harus dipertahankan sebagai string kosong: %s", body)
	}
	if v, ok := m["albumArt"]; !ok || v != nil {
		t.Errorf("albumArt harus hadir sebagai null eksplisit, dapat %v (ok=%v)", v, ok)
	}
}

func TestSpotifyTerakhirDiputarDanTanpaEnv(t *testing.T) {
	mock := spotifyMock(t, false)
	defer mock.Close()
	srv := newTestServer(t, spotifyCfg())
	srv.spotifyAccountBase = mock.URL
	srv.spotifyAPIBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/spotify", nil, nil)
	got := decodeJSON[spotifyResponse](t, rec)
	if got.IsPlaying || got.Title != "Lagu Lama" || got.Progress != nil {
		t.Errorf("recently-played salah: %+v", got)
	}

	srv2 := newTestServer(t, config.Config{})
	rec2 := do(t, srv2, http.MethodGet, "/api/spotify", nil, nil)
	got2 := decodeJSON[map[string]any](t, rec2)
	if got2["configured"] != false || got2["reason"] != "missing_env" {
		t.Errorf("tanpa env harus missing_env: %v", got2)
	}
}

// ---------------------------------------------------------------------
// wakatime
// ---------------------------------------------------------------------

func TestWakatimeTanpaKey503(t *testing.T) {
	srv := newTestServer(t, config.Config{})
	rec := do(t, srv, http.MethodGet, "/api/wakatime", nil, nil)
	if rec.Code != 503 {
		t.Fatalf("tanpa API key harus 503 jujur (bukan mock 200), dapat %d %s", rec.Code, rec.Body.String())
	}
	if !strings.Contains(rec.Body.String(), "wakatime not configured") {
		t.Errorf("body 503 harus menjelaskan belum dikonfigurasi: %s", rec.Body.String())
	}
}

// Personal OAuth token dipakai sebagai Bearer (API key kini ditolak
// WakaTime di endpoint data dengan 403) — dan bisa dipakai TANPA API key.
func TestWakatimeOAuthBearer(t *testing.T) {
	var gotAuth string
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.Contains(r.URL.Path, "/summaries"):
			_, _ = w.Write([]byte(`{"start":"2026-05-09T00:00:00+00:00","end":"2026-05-15T00:00:00+00:00","data":[{"range":{"date":"2026-05-09"},"grand_total":{"total_seconds":3600},"languages":[],"categories":[]}]}`))
		case strings.Contains(r.URL.Path, "all_time_since_today"):
			_, _ = w.Write([]byte(`{"data":{"text":"1 hrs 0 mins","total_seconds":3600}}`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{WakaTimeOAuthToken: "tok-uji-123"})
	srv.wakaTimeBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/wakatime", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("dengan OAuth token harus 200, dapat %d %s", rec.Code, rec.Body.String())
	}
	if gotAuth != "Bearer tok-uji-123" {
		t.Errorf("header Authorization harus Bearer dari OAuth token, dapat %q", gotAuth)
	}
}

func TestWakatimeAgregasi(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.Contains(r.URL.Path, "/summaries"):
			_, _ = w.Write([]byte(`{
				"start":"2026-05-09T00:00:00+00:00","end":"2026-05-15T00:00:00+00:00",
				"data":[
					{"range":{"date":"2026-05-09"},"grand_total":{"total_seconds":3600},"languages":[{"name":"TypeScript","percent":100}],"categories":[{"name":"Coding","percent":100}]},
					{"range":{"date":"2026-05-10"},"grand_total":{"total_seconds":7200},"languages":[{"name":"TypeScript","percent":50},{"name":"Go","percent":50}],"categories":[{"name":"Coding","percent":100}]}
				]}`))
		case strings.Contains(r.URL.Path, "all_time_since_today"):
			_, _ = w.Write([]byte(`{"data":{"text":"100 hrs 0 mins"}}`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{WakaTimeAPIKey: "waka-uji"})
	srv.wakaTimeBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/wakatime", nil, nil)
	got := decodeJSON[map[string]any](t, rec)
	if got["daily_avg"] != "1 hrs 30 mins" || got["this_week"] != "3 hrs 0 mins" {
		t.Errorf("total wakatime salah: daily=%v week=%v", got["daily_avg"], got["this_week"])
	}
	best := got["best_day"].(map[string]any)
	if best["date"] != "May 10, 2026" || best["time"] != "2 hrs 0 mins" {
		t.Errorf("best_day salah: %v", best)
	}
	if got["daily_avg_seconds"] != float64(5400) || got["this_week_seconds"] != float64(10800) {
		t.Errorf("field detik wakatime salah: daily=%v week=%v", got["daily_avg_seconds"], got["this_week_seconds"])
	}
	if best["seconds"] != float64(7200) || best["date_iso"] != "2026-05-10" {
		t.Errorf("best_day numerik salah: %v", best)
	}
	// Mock upstream hanya memberi text tanpa total_seconds → fallback
	// TS: all_time_seconds = total minggu berjalan (10800).
	if got["all_time_seconds"] != float64(10800) {
		t.Errorf("all_time_seconds fallback salah: %v", got["all_time_seconds"])
	}
	langs := got["languages"].([]any)
	// TS: (3600 + 0.5*7200)/10800 = 66.7 → 67 ; Go: 3600/10800 = 33.3 → 33
	if langs[0].(map[string]any)["percent"] != float64(67) {
		t.Errorf("persen TS harus 67: %v", langs)
	}
	if langs[1].(map[string]any)["percent"] != float64(33) {
		t.Errorf("persen Go harus 33: %v", langs)
	}
}

// ---------------------------------------------------------------------
// weather, monkeytype, duolingo, devto, medium, router-usage
// ---------------------------------------------------------------------

func TestWeatherParseAngkaString(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(`{"current_condition":[{"temp_C":"29","FeelsLikeC":"32","humidity":"78","weatherDesc":[{"value":"Partly cloudy"}],"weatherIconUrl":[{"value":"https://icon/x.png"}]}]}`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.weatherBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/weather", nil, nil)
	got := decodeJSON[map[string]any](t, rec)
	if got["temp_c"] != float64(29) || got["humidity"] != float64(78) || got["desc"] != "Partly cloudy" {
		t.Errorf("weather salah: %v", got)
	}
}

func TestWeatherWhitespaceDanRangeDitolak(t *testing.T) {
	for name, body := range map[string]string{
		"desc hanya whitespace":  `{"current_condition":[{"temp_C":"29","FeelsLikeC":"32","humidity":"78","weatherDesc":[{"value":"   "}],"weatherIconUrl":[{"value":"https://icon/x.png"}]}]}`,
		"humidity di luar 0-100": `{"current_condition":[{"temp_C":"29","FeelsLikeC":"32","humidity":"120","weatherDesc":[{"value":"Panas"}],"weatherIconUrl":[{"value":"https://icon/x.png"}]}]}`,
		"humidity NaN":           `{"current_condition":[{"temp_C":"29","FeelsLikeC":"32","humidity":"NaN","weatherDesc":[{"value":"Panas"}],"weatherIconUrl":[{"value":"https://icon/x.png"}]}]}`,
	} {
		mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			_, _ = w.Write([]byte(body))
		}))
		srv := newTestServer(t, config.Config{})
		srv.weatherBase = mock.URL
		rec := do(t, srv, http.MethodGet, "/api/weather", nil, nil)
		mock.Close()
		if rec.Code != 503 {
			t.Errorf("%s: harus 503, dapat %d %s", name, rec.Code, rec.Body.String())
		}
	}
}

// Icon hanya whitespace: BUKAN error request — icon dibuang menjadi null
// (seperti icon absen), kondisi lain tetap 200.
func TestWeatherIconWhitespaceJadiNull(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(`{"current_condition":[{"temp_C":"29","FeelsLikeC":"32","humidity":"78","weatherDesc":[{"value":"Panas"}],"weatherIconUrl":[{"value":"   "}]}]}`))
	}))
	defer mock.Close()
	srv := newTestServer(t, config.Config{})
	srv.weatherBase = mock.URL
	rec := do(t, srv, http.MethodGet, "/api/weather", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("icon whitespace tidak boleh menolak request, dapat %d %s", rec.Code, rec.Body.String())
	}
	got := decodeJSON[map[string]any](t, rec)
	if v, ok := got["icon"]; !ok || v != nil {
		t.Errorf("icon whitespace harus menjadi null, dapat %v (ok=%v)", v, ok)
	}
}

func TestMonkeytypeHitungPB(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(`{"data":{"personalBests":{"time":{"60":[{"wpm":90,"raw":95,"acc":98,"consistency":80,"language":"english"}],"15":[{"wpm":100,"raw":105,"acc":99,"consistency":85,"language":"english"},{"wpm":80,"raw":85,"acc":97,"consistency":70,"language":"english"}]}},"typingStats":{"timeTyping":3661,"completedTests":10,"startedTests":12},"streak":3}}`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.monkeytypeBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/monkeytype", nil, nil)
	got := decodeJSON[map[string]any](t, rec)
	if got["bestWpm"] != float64(100) || got["avgWpm"] != float64(90) {
		t.Errorf("best/avg wpm salah: %v", got)
	}
	if got["timeTyping"] != "1h 1m" || got["completedTests"] != float64(10) {
		t.Errorf("typingstats salah: %v", got)
	}
	modes := got["pbByMode"].([]any)
	if len(modes) != 2 || modes[0].(map[string]any)["mode"] != "15s" {
		t.Errorf("pbByMode harus terurut 15s lalu 60s: %v", modes)
	}
}

func TestDuolingoSortDanStreak(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = fmt.Fprint(w, `{"users":[{"totalXp":500,"streakData":{"currentStreak":{"length":12}},"courses":[{"title":"Spanish","xp":100,"learningLanguage":"es"},{"title":"Japanese","xp":400,"learningLanguage":"ja"}]}]}`)
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.duolingoBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/duolingo", nil, nil)
	got := decodeJSON[map[string]any](t, rec)
	if got["streak"] != float64(12) || got["totalXp"] != float64(500) {
		t.Errorf("duolingo salah: %v", got)
	}
	courses := got["courses"].([]any)
	if courses[0].(map[string]any)["title"] != "Japanese" {
		t.Errorf("course harus terurut XP desc: %v", courses)
	}
}

func TestDevtoMappingDanErrorUpstream(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(`[{"id":5,"title":"T","description":"D","url":"https://dev.to/x","published_at":"2026-01-01T00:00:00Z","reading_time_minutes":7,"cover_image":"cov","tag_list":["go"]},{"id":6,"title":"T2","description":null,"url":"https://dev.to/y","published_at":"2026-01-02T00:00:00Z","reading_time_minutes":3,"cover_image":null,"tag_list":[]}]`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.devToBase = mock.URL
	rec := do(t, srv, http.MethodGet, "/api/devto", nil, nil)
	got := decodeJSON[[]map[string]any](t, rec)
	if len(got) != 2 || got[0]["reading_time"] != float64(7) || got[0]["published_at"] == nil {
		t.Fatalf("mapping devto salah: %s", rec.Body.String())
	}
	// Null eksplisitupstream (cover_image/description) harus tetap hadir
	// sebagai null di JSON — seperti TS — bukan hilang.
	if v, ok := got[1]["cover_image"]; !ok || v != nil {
		t.Errorf("cover_image:null harus dipertahankan sebagai kunci null, dapat %v (ok=%v)", v, ok)
	}
	if v, ok := got[1]["description"]; !ok || v != nil {
		t.Errorf("description:null harus dipertahankan, dapat %v (ok=%v)", v, ok)
	}

	// Server mati → 502 jujur (bukan mock): UI menampilkan error + retry.
	srv2 := newTestServer(t, config.Config{})
	srv2.devToBase = "http://127.0.0.1:1"
	rec2 := do(t, srv2, http.MethodGet, "/api/devto", nil, nil)
	if rec2.Code != 502 {
		t.Errorf("upstream mati harus 502, dapat %d (%s)", rec2.Code, rec2.Body.String())
	}
}

func TestMediumParseRSS(t *testing.T) {
	const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel><title>Medium</title>
<item>
<title>Judul A</title>
<link>https://medium.com/@nateeki/a</link>
<pubDate>Mon, 20 Mar 2026 00:00:00 GMT</pubDate>
<category><![CDATA[threejs]]></category>
<category><![CDATA[react]]></category>
<description><![CDATA[<p>pendek</p>]]></description>
<content:encoded><![CDATA[<p>halo</p><img src="https://cdn-images-1.medium.com/max/800/pic.png" /> lanjutan teks]]></content:encoded>
</item>
<item>
<title>Judul B</title>
<link>https://medium.com/@nateeki/b</link>
<pubDate>Tue, 21 Mar 2026 00:00:00 GMT</pubDate>
<description><![CDATA[deskripsi b]]></description>
</item>
</channel></rss>`

	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = fmt.Fprint(w, rss)
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{MediumUsername: "nateeki"})
	srv.mediumBase = mock.URL + "/feed/@%s"

	rec := do(t, srv, http.MethodGet, "/api/medium", nil, nil)
	articles := decodeJSON[[]mediumArticle](t, rec)
	if len(articles) != 2 {
		t.Fatalf("harus 2 artikel: %s", rec.Body.String())
	}
	a := articles[0]
	if a.Title != "Judul A" || len(a.Tags) != 2 || a.Tags[0] != "threejs" {
		t.Errorf("artikel A salah: %+v", a)
	}
	if a.CoverImage == nil || !strings.Contains(*a.CoverImage, "cdn-images") {
		t.Errorf("cover harus dari cdn-images: %v", a.CoverImage)
	}
	if !strings.Contains(a.Description, "halo") {
		t.Errorf("deskripsi harus dari content:encoded: %q", a.Description)
	}
	if articles[1].CoverImage != nil || len(articles[1].Tags) != 0 {
		t.Errorf("artikel B tanpa cover/tags harus null/[]: %+v", articles[1])
	}
}

func TestRouterUsageAgregasiDanBelumDikonfigurasi(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer kunci-router" {
			http.Error(w, "auth salah", 401)
			return
		}
		_, _ = w.Write([]byte(`{"data":{"data":[
			{"tokens_prompt":"100","tokens_completion":50,"tokens_total":150,"total_usage":"0.5","request_count":3,"date__day":"2026-05-01"},
			{"tokens_prompt":200,"tokens_completion":25,"tokens_total":225,"total_usage":0.25,"request_count":2,"date__day":"2026-05-03"}
		]}}`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{OpenRouterManagementKey: "kunci-router"})
	srv.openRouterBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/router-usage", nil, nil)
	got := decodeJSON[routerUsage](t, rec)
	if !got.Configured || got.TotalTokens != 375 || got.Requests != 5 || got.Cost != 0.75 {
		t.Errorf("agregasi router salah: %+v", got)
	}
	if got.UpdatedAt == nil || *got.UpdatedAt != "2026-05-03" {
		t.Errorf("updatedAt harus hari terakhir: %v", got.UpdatedAt)
	}

	srv2 := newTestServer(t, config.Config{})
	rec2 := do(t, srv2, http.MethodGet, "/api/router-usage", nil, nil)
	got2 := decodeJSON[routerUsage](t, rec2)
	if got2.Configured || got2.Days != 30 {
		t.Errorf("tanpa key harus unconfigured 30 hari: %+v", got2)
	}
}

func TestGzipThresholdKecilTetapIdentity(t *testing.T) {
	mock := spotifyMock(t, true)
	defer mock.Close()
	srv := newTestServer(t, spotifyCfg())
	srv.spotifyAccountBase = mock.URL
	srv.spotifyAPIBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/spotify", nil, map[string]string{"Accept-Encoding": "gzip"})
	if ce := rec.Header().Get("Content-Encoding"); ce != "" {
		t.Errorf("payload kecil (<500B) tidak boleh gzip, dapat Content-Encoding=%q", ce)
	}
	if vary := rec.Header().Get("Vary"); vary != "Accept-Encoding" {
		t.Errorf("Vary harus persis Accept-Encoding, dapat %q", vary)
	}
}

// Player Spotify error jaringan SETELAH token sukses harus jujur
// upstream_error (paritas TS yang throw), bukan configured:true kosong.
func TestSpotifyPlayerJaringanGagalUpstreamError(t *testing.T) {
	tokenMock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"access_token":"tok123","expires_in":3600}`))
	}))
	defer tokenMock.Close()
	apiMock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if hj, ok := w.(http.Hijacker); ok {
			conn, _, _ := hj.Hijack()
			_ = conn.Close()
			return
		}
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer apiMock.Close()

	srv := newTestServer(t, spotifyCfg())
	srv.spotifyAccountBase = tokenMock.URL
	srv.spotifyAPIBase = apiMock.URL

	rec := do(t, srv, http.MethodGet, "/api/spotify", nil, nil)
	if rec.Code != http.StatusOK || rec.Body.String() != `{"isPlaying":false,"configured":false,"reason":"upstream_error"}` {
		t.Fatalf("player mati jaringan harus upstream_error jujur, dapat %d %s", rec.Code, rec.Body.String())
	}
}

// Fallback Medium (mock) + neg-cache: upstream 500 → request kedua tidak
// menembak upstream lagi selama jendela neg 30 dtk.
func TestMediumErrorDanNegCache(t *testing.T) {
	var hits atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(500)
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{MediumUsername: "nateeki"})
	srv.mediumBase = mock.URL + "/feed/@%s"

	rec := do(t, srv, http.MethodGet, "/api/medium", nil, nil)
	if rec.Code != 502 {
		t.Fatalf("upstream medium mati harus 502 (bukan mock 200), dapat %d", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), "medium upstream unavailable") {
		t.Errorf("body 502 harus menjelaskan upstream: %s", rec.Body.String())
	}
	rec = do(t, srv, http.MethodGet, "/api/medium", nil, nil)
	if rec.Code != 502 {
		t.Fatalf("request kedua (neg-cache) harus 502, dapat %d", rec.Code)
	}
	if got := hits.Load(); got != 1 {
		t.Errorf("upstream medium harus hanya ditembak 1x selama neg-cache, dapat %dx", got)
	}
}

// Feed 200 tanpa <channel> tidak terurai = 502 jujur (paritas TS),
// bukan 200 [] yang menyamar sebagai feed kosong valid.
func TestMediumTanpaChannel502(t *testing.T) {
	var hits atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.Header().Set("Content-Type", "application/rss+xml")
		_, _ = w.Write([]byte(`<?xml version="1.0"?><rss version="2.0"></rss>`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{MediumUsername: "nateeki"})
	srv.mediumBase = mock.URL + "/feed/@%s"

	rec := do(t, srv, http.MethodGet, "/api/medium", nil, nil)
	if rec.Code != 502 {
		t.Fatalf("feed tanpa <channel> harus 502, dapat %d %s", rec.Code, rec.Body.String())
	}
	rec = do(t, srv, http.MethodGet, "/api/medium", nil, nil)
	if rec.Code != 502 {
		t.Fatalf("request kedua (neg-cache) harus 502, dapat %d", rec.Code)
	}
	if got := hits.Load(); got != 1 {
		t.Errorf("upstream medium harus hanya ditembak 1x selama neg-cache, dapat %dx", got)
	}
}

// Neg-cache untuk handler yang ditambahkan di dc73df7 (wave-16 gap test):
// upstream 500 → request kedua tidak menembak upstream lagi selama jendela
// neg 30 dtk, dan status/body fallback-nya persis jalur error lama.
func TestDuolingoNegCache(t *testing.T) {
	var hits atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(500)
	}))
	defer mock.Close()
	srv := newTestServer(t, config.Config{DuolingoUsername: "EKI"})
	srv.duolingoBase = mock.URL
	for i := 0; i < 2; i++ {
		rec := do(t, srv, http.MethodGet, "/api/duolingo", nil, nil)
		if rec.Code != 500 || rec.Body.String() != `{"error":true}` {
			t.Fatalf("request %d: harus fallback 500 error persis, dapat %d %s", i, rec.Code, rec.Body.String())
		}
	}
	if got := hits.Load(); got != 1 {
		t.Errorf("upstream duolingo harus hanya ditembak 1x selama neg-cache, dapat %dx", got)
	}
}

func TestMonkeytypeNegCache(t *testing.T) {
	var hits atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(500)
	}))
	defer mock.Close()
	srv := newTestServer(t, config.Config{MonkeytypeUsername: "NeiaKI"})
	srv.monkeytypeBase = mock.URL
	for i := 0; i < 2; i++ {
		rec := do(t, srv, http.MethodGet, "/api/monkeytype", nil, nil)
		if rec.Code != 500 || rec.Body.String() != `{"error":true}` {
			t.Fatalf("request %d: harus fallback 500 error persis, dapat %d %s", i, rec.Code, rec.Body.String())
		}
	}
	if got := hits.Load(); got != 1 {
		t.Errorf("upstream monkeytype harus hanya ditembak 1x selama neg-cache, dapat %dx", got)
	}
}

func TestWeatherNegCache(t *testing.T) {
	var hits atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(500)
	}))
	defer mock.Close()
	srv := newTestServer(t, config.Config{WeatherLocation: "Jakarta"})
	srv.weatherBase = mock.URL
	for i := 0; i < 2; i++ {
		rec := do(t, srv, http.MethodGet, "/api/weather", nil, nil)
		if rec.Code != 503 || rec.Body.String() != `{"error":"unavailable"}` {
			t.Fatalf("request %d: harus fallback 503 unavailable persis, dapat %d %s", i, rec.Code, rec.Body.String())
		}
	}
	if got := hits.Load(); got != 1 {
		t.Errorf("upstream weather harus hanya ditembak 1x selama neg-cache, dapat %dx", got)
	}
}

func TestRouterUsageNegCache(t *testing.T) {
	var hits atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(500)
	}))
	defer mock.Close()
	srv := newTestServer(t, config.Config{OpenRouterManagementKey: "test-key"})
	srv.openRouterBase = mock.URL
	for i := 0; i < 2; i++ {
		rec := do(t, srv, http.MethodGet, "/api/router-usage", nil, nil)
		if rec.Code != 200 {
			t.Fatalf("request %d: harus fallback 200 unconfigured, dapat %d %s", i, rec.Code, rec.Body.String())
		}
		got := decodeJSON[routerUsage](t, rec)
		if got.Configured || got.Days != routerUsageDays {
			t.Fatalf("request %d: fallback harus unconfigured %d hari, dapat %+v", i, routerUsageDays, got)
		}
	}
	if got := hits.Load(); got != 1 {
		t.Errorf("upstream openrouter harus hanya ditembak 1x selama neg-cache, dapat %dx", got)
	}
}
