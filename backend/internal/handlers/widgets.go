package handlers

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"math"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

// =====================================================================
// posts & now-reading (baca file lokal)
// =====================================================================

func (s *Server) posts(w http.ResponseWriter, r *http.Request) {
	// Sengaja TANPA cache server: file blog kecil dan selalu harus segar
	// (versi TS membaca dari FS tiap request). Cache 1 jam di memory+DB
	// persisten pernah membuat artikel baru tak terlihat sampai 1 jam
	// dan folder hilang ter-cache sebagai [] sukses.
	// ?locale=id → varian Indonesia (fallback EN per artikel); selain
	// itu EN. Sama seperti route TS /api/posts.
	locale := "en"
	if r.URL.Query().Get("locale") == "id" {
		locale = "id"
	}
	list := []any{}
	if s.blog != nil {
		for _, post := range s.blog.ListLocale(locale) {
			list = append(list, post)
		}
	}
	body, _ := marshalJSON(list)
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(3600))
}

func (s *Server) nowReading(w http.ResponseWriter, r *http.Request) {
	// File kecil — dibaca tiap request (tanpa cache persisten yang bisa
	// bertahan lintas deploy). File korup/null → JSON null seperti TS.
	path := filepath.Join(s.cfg.ContentDir, "now-reading.json")
	raw, err := os.ReadFile(path)
	if err != nil {
		writeBytes(w, http.StatusOK, []byte(`null`), publicCacheHeaders(3600))
		return
	}
	var obj map[string]json.RawMessage
	if err := json.Unmarshal(raw, &obj); err != nil || obj == nil {
		writeBytes(w, http.StatusOK, []byte(`null`), publicCacheHeaders(3600))
		return
	}
	var cover any = nil
	if isbnRaw, ok := obj["isbn"]; ok {
		var isbn string
		if err := json.Unmarshal(isbnRaw, &isbn); err == nil && isbn != "" {
			cover = "https://covers.openlibrary.org/b/isbn/" + isbn + "-M.jpg"
		}
	}
	coverJSON, _ := json.Marshal(cover)
	obj["cover"] = coverJSON
	body, err := json.Marshal(obj)
	if err != nil {
		writeBytes(w, http.StatusOK, []byte(`null`), publicCacheHeaders(3600))
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(3600))
}

// =====================================================================
// brilliant (manual dari env, validasi ketat seperti versi TS)
// =====================================================================

type brilliantCourse struct {
	Title    string  `json:"title"`
	Progress float64 `json:"progress"`
}

// parseStatBrilliant meniru parseStat: Number(value) harus integer
// dalam rentang [0, max]. "42.0" lolos di JS (Number → 42), jadi di sini
// kita parse sebagai float lalu cek integral — bukan ParseInt.
func parseStatBrilliant(value string, max float64) (*int64, bool) {
	if strings.TrimSpace(value) == "" {
		return nil, false
	}
	n, err := strconv.ParseFloat(strings.TrimSpace(value), 64)
	if err != nil || math.IsNaN(n) || math.IsInf(n, 0) || n != math.Trunc(n) || n < 0 || n > max {
		return nil, false
	}
	v := int64(n)
	return &v, true
}

func parseBrilliantCourses(value string) ([]brilliantCourse, bool) {
	if strings.TrimSpace(value) == "" {
		return nil, false
	}
	var parsed []map[string]any
	if err := json.Unmarshal([]byte(value), &parsed); err != nil || parsed == nil || len(parsed) > 12 {
		return nil, false
	}
	courses := []brilliantCourse{}
	for _, item := range parsed {
		title, okTitle := item["title"].(string)
		progress, okProg := item["progress"].(float64)
		if !okTitle || !okProg {
			return nil, false
		}
		if strings.TrimSpace(title) == "" || len([]rune(title)) > 100 || math.IsNaN(progress) || progress < 0 || progress > 100 {
			return nil, false
		}
		courses = append(courses, brilliantCourse{Title: title, Progress: progress})
	}
	return courses, true
}

func (s *Server) brilliant(w http.ResponseWriter, r *http.Request) {
	streak, ok1 := parseStatBrilliant(s.cfg.BrilliantStreak, 100_000)
	totalXp, ok2 := parseStatBrilliant(s.cfg.BrilliantTotalXP, 1_000_000_000)
	lessons, ok3 := parseStatBrilliant(s.cfg.BrilliantLessonsCompleted, 1_000_000)
	courses, ok4 := parseBrilliantCourses(s.cfg.BrilliantCoursesJSON)

	if !ok1 || !ok2 || !ok3 || !ok4 {
		writeBytes(w, http.StatusServiceUnavailable, []byte(`{"error":true}`), noStore)
		return
	}
	headers := map[string]string{
		"Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
	}
	body, _ := marshalJSON(map[string]any{
		"streak":           *streak,
		"totalXp":          *totalXp,
		"lessonsCompleted": *lessons,
		"courses":          courses,
	})
	writeBytes(w, http.StatusOK, body, headers)
}

// =====================================================================
// devto
// =====================================================================

// Dummy sementara (permintaan pemilik, padanan route TS): username
// tanpa artikel → placeholder yang tautannya hidup (ke dev.to),
// digantikan otomatis oleh artikel asli begitu DEVTO_USERNAME
// menunjuk akun yang punya tulisan. Upstream gagal tetap 502 jujur.
func devtoMockBody() []byte {
	raw := []map[string]any{
		{
			"id": 1, "title": "Building a Full-Stack App with Next.js 15 and Supabase",
			"description": "A step-by-step guide to building a production-ready full-stack app using Next.js App Router, TypeScript, Tailwind CSS, and Supabase as the backend.",
			"url":         "https://dev.to", "published_at": "2026-04-10T00:00:00Z", "reading_time": 10,
			"cover_image": "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&q=80",
			"tags":        []string{"nextjs", "supabase", "typescript", "webdev"},
		},
		{
			"id": 2, "title": "Hyprland + Arch Linux: My Dev Workstation Setup",
			"description": "How I set up a minimal, fast, and beautiful development workstation on Arch Linux using Hyprland WM, Waybar, Alacritty, and custom dotfiles.",
			"url":         "https://dev.to", "published_at": "2026-02-28T00:00:00Z", "reading_time": 8,
			"cover_image": "https://images.unsplash.com/photo-1629654297299-c8506221ca97?w=800&q=80",
			"tags":        []string{"linux", "archlinux", "hyprland", "productivity"},
		},
	}
	body, _ := marshalJSON(raw)
	return body
}

func (s *Server) devto(w http.ResponseWriter, r *http.Request) {
	if s.negHit(r.Context(), "devto:articles") {
		writeBytes(w, http.StatusBadGateway, []byte(`{"error":"devto upstream unavailable"}`), noStore)
		return
	}
	body, err := s.cached(r.Context(), "devto:articles", 1800*time.Second, func(ctx context.Context) ([]byte, error) {
		u := fmt.Sprintf("%s/api/articles?username=%s&per_page=10",
			strings.TrimRight(s.devToBase, "/"), url.QueryEscape(s.cfg.DevToUsername))
		var raw []map[string]any
		if err := s.getJSON(ctx, u, nil, 15*time.Second, &raw); err != nil {
			return nil, err
		}
		if len(raw) == 0 {
			// Dummy sementara (permintaan pemilik): placeholder
			// bertautan hidup, bukan [] kosong.
			return devtoMockBody(), nil
		}
		out := []map[string]any{}
		for _, a := range raw {
			// Kunci disertakan bila upstream MEMILIKI kunci itu — meniru
			// semantik TS: undefined hilang dari JSON, tetapi null eksplisit
			// (cover_image:null adalah kasus lazim dev.to) tetap null.
			// Cek nilai != nil akan membuang null eksplisit secara keliru.
			item := map[string]any{}
			if v, ok := a["id"]; ok {
				item["id"] = v
			}
			if v, ok := a["title"]; ok {
				item["title"] = v
			}
			if v, ok := a["description"]; ok {
				item["description"] = v
			}
			if v, ok := a["url"]; ok {
				item["url"] = v
			}
			if v, ok := a["published_at"]; ok {
				item["published_at"] = v
			}
			if v, ok := a["reading_time_minutes"]; ok {
				item["reading_time"] = v
			}
			if v, ok := a["cover_image"]; ok {
				item["cover_image"] = v
			}
			if v, ok := a["tag_list"]; ok {
				item["tags"] = v
			}
			out = append(out, item)
		}
		return marshalJSON(out)
	})
	if err != nil {
		s.markNeg("devto:articles", err)
		writeBytes(w, http.StatusBadGateway, []byte(`{"error":"devto upstream unavailable"}`), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(1800))
}

// =====================================================================
// medium (RSS) — parser XML sungguhan menggantikan regex versi TS
// =====================================================================

type mediumArticle struct {
	ID          int      `json:"id"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	URL         string   `json:"url"`
	PublishedAt string   `json:"published_at"`
	CoverImage  *string  `json:"cover_image"`
	Tags        []string `json:"tags"`
}

// Mock Medium dibuang: kegagalan/ketiadaan feed kini dijawab jujur
// (502 / []), bukan artikel palsu — sama seperti devto.

type rssFeed struct {
	Channel struct {
		Items []struct {
			Title       string   `xml:"title"`
			Link        string   `xml:"link"`
			PubDate     string   `xml:"pubDate"`
			Description string   `xml:"description"`
			Encoded     string   `xml:"encoded"`
			Categories  []string `xml:"category"`
		} `xml:"item"`
	} `xml:"channel"`
}

var (
	mediumImgCDNRe = regexp.MustCompile(`src="(https://cdn-images[^"]+)"`)
	htmlImgSrcRe   = regexp.MustCompile(`<img[^>]+src="([^"]+)"`)
	htmlTagRe      = regexp.MustCompile(`<[^>]+>`)
	htmlEntityRe   = regexp.MustCompile(`&[^;]+;`)
	whitespaceRe   = regexp.MustCompile(`\s+`)
)

func extractFirstImage(html string) *string {
	if m := mediumImgCDNRe.FindStringSubmatch(html); m != nil {
		return &m[1]
	}
	if m := htmlImgSrcRe.FindStringSubmatch(html); m != nil {
		return &m[1]
	}
	return nil
}

func extractMediumText(html string) string {
	text := htmlTagRe.ReplaceAllString(html, " ")
	text = htmlEntityRe.ReplaceAllString(text, " ")
	text = strings.TrimSpace(whitespaceRe.ReplaceAllString(text, " "))
	runes := []rune(text)
	if len(runes) > 220 {
		return string(runes[:220]) + "…"
	}
	return text
}

func parseMediumRSS(xmlBody []byte) []mediumArticle {
	var feed rssFeed
	if err := xml.Unmarshal(xmlBody, &feed); err != nil {
		return nil
	}
	out := []mediumArticle{}
	for i, item := range feed.Channel.Items {
		if i >= 10 {
			break
		}
		content := item.Encoded
		descSource := content
		if descSource == "" {
			descSource = item.Description
		}
		cover := extractFirstImage(content)
		if cover == nil {
			cover = extractFirstImage(item.Description)
		}
		tags := item.Categories
		if tags == nil {
			tags = []string{}
		}
		out = append(out, mediumArticle{
			ID:          i + 1,
			Title:       item.Title,
			Description: extractMediumText(descSource),
			URL:         item.Link,
			PublishedAt: item.PubDate,
			CoverImage:  cover,
			Tags:        tags,
		})
	}
	return out
}

func (s *Server) medium(w http.ResponseWriter, r *http.Request) {
	if s.negHit(r.Context(), "medium:articles") {
		writeBytes(w, http.StatusBadGateway, []byte(`{"error":"medium upstream unavailable"}`), noStore)
		return
	}
	body, err := s.cached(r.Context(), "medium:articles", 300*time.Second, func(ctx context.Context) ([]byte, error) {
		u := fmt.Sprintf(s.mediumBase, url.PathEscape(s.cfg.MediumUsername))
		ctx, cancel := withTimeout(ctx, 15*time.Second)
		defer cancel()
		status, raw, err := s.doUpstream(ctx, http.MethodGet, u,
			map[string]string{"User-Agent": "Mozilla/5.0 (compatible; RSS reader)"}, nil)
		if err != nil || !is2xx(status) {
			return nil, fmt.Errorf("medium feed tidak tersedia")
		}
		if !bytes.Contains(raw, []byte("<channel")) {
			return nil, fmt.Errorf("medium feed tidak terurai")
		}
		articles := parseMediumRSS(raw)
		if articles == nil {
			return nil, fmt.Errorf("medium feed tidak terurai")
		}
		// Feed valid tanpa artikel → [] jujur lewat marshal di bawah.
		return marshalJSON(articles)
	})
	if err != nil {
		s.markNeg("medium:articles", err)
		writeBytes(w, http.StatusBadGateway, []byte(`{"error":"medium upstream unavailable"}`), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(300))
}

// =====================================================================
// duolingo
// =====================================================================

func (s *Server) duolingo(w http.ResponseWriter, r *http.Request) {
	if s.negHit(r.Context(), "duolingo:user") {
		writeBytes(w, http.StatusInternalServerError, []byte(`{"error":true}`), noStore)
		return
	}
	body, err := s.cached(r.Context(), "duolingo:user", time.Hour, func(ctx context.Context) ([]byte, error) {
		u := fmt.Sprintf("%s/users?username=%s",
			strings.TrimRight(s.duolingoBase, "/"), url.QueryEscape(s.cfg.DuolingoUsername))
		var payload struct {
			Users []struct {
				StreakData *struct {
					CurrentStreak *struct {
						Length *int `json:"length"`
					} `json:"currentStreak"`
				} `json:"streakData"`
				Streak  *int `json:"streak"`
				TotalXp int  `json:"totalXp"`
				Courses []struct {
					Title            string `json:"title"`
					Xp               int    `json:"xp"`
					LearningLanguage string `json:"learningLanguage"`
				} `json:"courses"`
			} `json:"users"`
		}
		if err := s.getJSON(ctx, u, map[string]string{
			"User-Agent": "Mozilla/5.0", "Accept": "application/json",
		}, 15*time.Second, &payload); err != nil {
			return nil, err
		}
		if len(payload.Users) == 0 {
			return nil, fmt.Errorf("user duolingo tidak ditemukan")
		}
		user := payload.Users[0]
		streak := 0
		if user.StreakData != nil && user.StreakData.CurrentStreak != nil && user.StreakData.CurrentStreak.Length != nil {
			streak = *user.StreakData.CurrentStreak.Length
		} else if user.Streak != nil {
			streak = *user.Streak
		}
		courses := append([]struct {
			Title            string `json:"title"`
			Xp               int    `json:"xp"`
			LearningLanguage string `json:"learningLanguage"`
		}(nil), user.Courses...)
		sort.SliceStable(courses, func(i, j int) bool { return courses[i].Xp > courses[j].Xp })
		outCourses := []map[string]any{}
		for _, c := range courses {
			outCourses = append(outCourses, map[string]any{
				"title": c.Title, "xp": c.Xp, "lang": c.LearningLanguage,
			})
		}
		return marshalJSON(map[string]any{
			"streak": streak, "totalXp": user.TotalXp, "courses": outCourses,
		})
	})
	if err != nil {
		s.markNeg("duolingo:user", err)
		writeBytes(w, http.StatusInternalServerError, []byte(`{"error":true}`), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(3600))
}

// =====================================================================
// monkeytype
// =====================================================================

type pbEntry struct {
	Wpm         float64 `json:"wpm"`
	Raw         float64 `json:"raw"`
	Acc         float64 `json:"acc"`
	Consistency float64 `json:"consistency"`
	Language    string  `json:"language"`
}

func leadingInt(s string) int {
	n := 0
	for _, c := range s {
		if c < '0' || c > '9' {
			break
		}
		n = n*10 + int(c-'0')
	}
	return n
}

func (s *Server) monkeytype(w http.ResponseWriter, r *http.Request) {
	if s.negHit(r.Context(), "monkeytype:profile") {
		writeBytes(w, http.StatusInternalServerError, []byte(`{"error":true}`), noStore)
		return
	}
	body, err := s.cached(r.Context(), "monkeytype:profile", 1800*time.Second, func(ctx context.Context) ([]byte, error) {
		u := fmt.Sprintf("%s/users/%s/profile",
			strings.TrimRight(s.monkeytypeBase, "/"), url.PathEscape(s.cfg.MonkeytypeUsername))
		var payload struct {
			Data *struct {
				PersonalBests *struct {
					Time map[string][]pbEntry `json:"time"`
				} `json:"personalBests"`
				TypingStats *struct {
					TimeTyping     float64 `json:"timeTyping"`
					CompletedTests int     `json:"completedTests"`
					StartedTests   int     `json:"startedTests"`
				} `json:"typingStats"`
				Streak int `json:"streak"`
			} `json:"data"`
		}
		if err := s.getJSON(ctx, u, map[string]string{
			"Accept": "application/json", "User-Agent": "Mozilla/5.0",
		}, 15*time.Second, &payload); err != nil {
			return nil, err
		}
		if payload.Data == nil {
			return nil, fmt.Errorf("data monkeytype kosong")
		}
		d := payload.Data

		allPBs := []pbEntry{}
		pbByModeRaw := map[string][]pbEntry{}
		if d.PersonalBests != nil && d.PersonalBests.Time != nil {
			pbByModeRaw = d.PersonalBests.Time
			for _, entries := range pbByModeRaw {
				allPBs = append(allPBs, entries...)
			}
		}

		bestWpm, bestRaw, bestAcc, bestCons := 0.0, 0.0, 0.0, 0.0
		sumWpm := 0.0
		for _, p := range allPBs {
			bestWpm = math.Max(bestWpm, p.Wpm)
			bestRaw = math.Max(bestRaw, p.Raw)
			bestAcc = math.Max(bestAcc, p.Acc)
			bestCons = math.Max(bestCons, p.Consistency)
			sumWpm += p.Wpm
		}
		avgWpm := 0
		if len(allPBs) > 0 {
			avgWpm = int(math.Round(sumWpm / float64(len(allPBs))))
		}

		type modeBest struct {
			Mode        string `json:"mode"`
			Wpm         int    `json:"wpm"`
			Acc         int    `json:"acc"`
			Consistency int    `json:"consistency"`
			sortKey     int
		}
		modes := []modeBest{}
		for mode, entries := range pbByModeRaw {
			best := pbEntry{}
			for _, e := range entries {
				if e.Wpm > best.Wpm {
					best = e
				}
			}
			modes = append(modes, modeBest{
				Mode: mode + "s", Wpm: int(math.Round(best.Wpm)),
				Acc: int(math.Round(best.Acc)), Consistency: int(math.Round(best.Consistency)),
				sortKey: leadingInt(mode),
			})
		}
		sort.SliceStable(modes, func(i, j int) bool { return modes[i].sortKey < modes[j].sortKey })
		pbByMode := []map[string]any{}
		for _, m := range modes {
			pbByMode = append(pbByMode, map[string]any{
				"mode": m.Mode, "wpm": m.Wpm, "acc": m.Acc, "consistency": m.Consistency,
			})
		}

		completed, started, streak := 0, 0, d.Streak
		timeTypingSecs := 0.0
		if d.TypingStats != nil {
			completed = d.TypingStats.CompletedTests
			started = d.TypingStats.StartedTests
			timeTypingSecs = d.TypingStats.TimeTyping
		}
		hours := int(timeTypingSecs) / 3600
		mins := (int(timeTypingSecs) % 3600) / 60

		return marshalJSON(map[string]any{
			"bestWpm":         int(math.Round(bestWpm)),
			"bestRaw":         int(math.Round(bestRaw)),
			"bestAcc":         math.Round(bestAcc*10) / 10,
			"bestConsistency": math.Round(bestCons*10) / 10,
			"avgWpm":          avgWpm,
			"completedTests":  completed,
			"startedTests":    started,
			"timeTyping":      fmt.Sprintf("%dh %dm", hours, mins),
			"streak":          streak,
			"pbByMode":        pbByMode,
		})
	})
	if err != nil {
		s.markNeg("monkeytype:profile", err)
		writeBytes(w, http.StatusInternalServerError, []byte(`{"error":true}`), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(1800))
}

// =====================================================================
// weather (wttr.in)
// =====================================================================

func parseWttrFloat(s string) (float64, bool) {
	n, err := strconv.ParseFloat(strings.TrimSpace(s), 64)
	return n, err == nil
}

func (s *Server) weather(w http.ResponseWriter, r *http.Request) {
	if s.negHit(r.Context(), "weather:current") {
		writeBytes(w, http.StatusServiceUnavailable, []byte(`{"error":"unavailable"}`), noStore)
		return
	}
	body, err := s.cached(r.Context(), "weather:current", 1800*time.Second, func(ctx context.Context) ([]byte, error) {
		u := fmt.Sprintf("%s/%s?format=j1", strings.TrimRight(s.weatherBase, "/"), s.cfg.WeatherLocation)
		var payload struct {
			CurrentCondition []struct {
				TempC       string `json:"temp_C"`
				FeelsLikeC  string `json:"FeelsLikeC"`
				Humidity    string `json:"humidity"`
				WeatherDesc []struct {
					Value string `json:"value"`
				} `json:"weatherDesc"`
				WeatherIconURL []struct {
					Value string `json:"value"`
				} `json:"weatherIconUrl"`
			} `json:"current_condition"`
		}
		if err := s.getJSON(ctx, u, nil, 15*time.Second, &payload); err != nil {
			return nil, err
		}
		if len(payload.CurrentCondition) == 0 {
			return nil, fmt.Errorf("wttr.in kosong")
		}
		cur := payload.CurrentCondition[0]
		if len(cur.WeatherDesc) == 0 {
			return nil, fmt.Errorf("wttr.in: weatherDesc kosong")
		}
		// Whitespace saja bukan kondisi valid — trim dulu sebelum dipakai.
		desc := strings.TrimSpace(cur.WeatherDesc[0].Value)
		var icon *string
		if len(cur.WeatherIconURL) > 0 {
			if v := strings.TrimSpace(cur.WeatherIconURL[0].Value); v != "" {
				icon = &v
			}
		}
		tempC, ok1 := parseWttrFloat(cur.TempC)
		feelsLike, ok2 := parseWttrFloat(cur.FeelsLikeC)
		humidity, ok3 := parseWttrFloat(cur.Humidity)
		if !ok1 || !ok2 || !ok3 || desc == "" ||
			math.IsNaN(tempC) || math.IsInf(tempC, 0) ||
			math.IsNaN(feelsLike) || math.IsInf(feelsLike, 0) ||
			math.IsNaN(humidity) || math.IsInf(humidity, 0) ||
			humidity < 0 || humidity > 100 {
			return nil, fmt.Errorf("wttr.in: field kondisi tidak valid")
		}
		return marshalJSON(map[string]any{
			"temp_c":       tempC,
			"feels_like_c": feelsLike,
			"humidity":     humidity,
			"desc":         desc,
			"icon":         icon,
		})
	})
	if err != nil {
		s.markNeg("weather:current", err)
		writeBytes(w, http.StatusServiceUnavailable, []byte(`{"error":"unavailable"}`), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(1800))
}

// =====================================================================
// wakatime
// =====================================================================

func fmtWakaTime(totalSeconds int64) string {
	h := totalSeconds / 3600
	m := (totalSeconds % 3600) / 60
	if h > 0 {
		return fmt.Sprintf("%d hrs %d mins", h, m)
	}
	if m > 0 {
		return fmt.Sprintf("%d mins", m)
	}
	return "0 mins"
}

// fmtWakaDate memformat tanggal ISO menjadi "Jan 02, 2006" (en-US).
// Perbaikan dari versi TS: tanggal di-parse sebagai UTC lalu diformat
// di UTC, sehingga hari tidak bergeser tergantung timezone server.
func fmtWakaDate(iso string) string {
	iso = strings.TrimSpace(iso)
	if t, err := time.Parse(time.RFC3339, iso); err == nil {
		return t.UTC().Format("Jan 02, 2006")
	}
	if t, err := time.Parse("2006-01-02", iso); err == nil {
		return t.UTC().Format("Jan 02, 2006")
	}
	return iso
}

// Mock WakaTime dibuang: tanpa API key / upstream gagal kini 503/502
// jujur (UI menampilkan unavailable), bukan statistik palsu.

func sortedPercents(secondsByName map[string]float64, limit int) []map[string]any {
	total := 0.0
	for _, v := range secondsByName {
		total += v
	}
	out := []map[string]any{}
	if total == 0 {
		return out
	}
	type kv struct {
		name string
		sec  float64
	}
	pairs := []kv{}
	for n, sec := range secondsByName {
		pairs = append(pairs, kv{n, sec})
	}
	sort.SliceStable(pairs, func(i, j int) bool { return pairs[i].sec > pairs[j].sec })
	for i, p := range pairs {
		if limit > 0 && i >= limit {
			break
		}
		out = append(out, map[string]any{
			"name": p.name, "percent": int(math.Round(p.sec / total * 100)),
		})
	}
	return out
}

func (s *Server) wakatime(w http.ResponseWriter, r *http.Request) {
	if s.cfg.WakaTimeAPIKey == "" && s.cfg.WakaTimeOAuthToken == "" {
		writeBytes(w, http.StatusServiceUnavailable, []byte(`{"error":"wakatime not configured"}`), noStore)
		return
	}
	if s.negHit(r.Context(), "wakatime:stats") {
		writeBytes(w, http.StatusBadGateway, []byte(`{"error":"wakatime upstream unavailable"}`), noStore)
		return
	}
	body, err := s.cached(r.Context(), "wakatime:stats", 900*time.Second, func(ctx context.Context) ([]byte, error) {
		// WakaTime menolak API key di endpoint data (403 "API Keys are
		// only for plugins") — personal OAuth token Bearer bila ada,
		// Basic key hanya fallback kompatibilitas.
		authHeader := "Basic " + base64.StdEncoding.EncodeToString([]byte(s.cfg.WakaTimeAPIKey))
		if s.cfg.WakaTimeOAuthToken != "" {
			authHeader = "Bearer " + s.cfg.WakaTimeOAuthToken
		}
		headers := map[string]string{"Authorization": authHeader}
		now := time.Now().UTC()
		today := now.Format("2006-01-02")
		weekAgo := now.AddDate(0, 0, -7).Format("2006-01-02")

		type dayEntry struct {
			Range struct {
				Date string `json:"date"`
			} `json:"range"`
			GrandTotal struct {
				TotalSeconds float64 `json:"total_seconds"`
			} `json:"grand_total"`
			Languages []struct {
				Name    string  `json:"name"`
				Percent float64 `json:"percent"`
			} `json:"languages"`
			Categories []struct {
				Name    string  `json:"name"`
				Percent float64 `json:"percent"`
			} `json:"categories"`
		}
		var summaries struct {
			Data  []dayEntry `json:"data"`
			Start string     `json:"start"`
			End   string     `json:"end"`
		}
		summariesURL := fmt.Sprintf("%s/api/v1/users/current/summaries?start=%s&end=%s",
			strings.TrimRight(s.wakaTimeBase, "/"), weekAgo, today)
		if err := s.getJSON(ctx, summariesURL, headers, 15*time.Second, &summaries); err != nil {
			return nil, err
		}

		allTimeText := ""
		allTimeSeconds := 0.0
		var allTime struct {
			Data *struct {
				Text         *string  `json:"text"`
				TotalSeconds *float64 `json:"total_seconds"`
			} `json:"data"`
		}
		allTimeURL := strings.TrimRight(s.wakaTimeBase, "/") + "/api/v1/users/current/all_time_since_today"
		if err := s.getJSON(ctx, allTimeURL, headers, 15*time.Second, &allTime); err == nil && allTime.Data != nil {
			if allTime.Data.Text != nil {
				allTimeText = *allTime.Data.Text
			}
			if allTime.Data.TotalSeconds != nil {
				allTimeSeconds = *allTime.Data.TotalSeconds
			}
		}

		days := summaries.Data
		totalSeconds := 0.0
		activeDays := 0
		langSeconds := map[string]float64{}
		catSeconds := map[string]float64{}
		var bestDay *dayEntry
		for i := range days {
			d := &days[i]
			dayTotal := d.GrandTotal.TotalSeconds
			totalSeconds += dayTotal
			if dayTotal > 0 {
				activeDays++
				for _, l := range d.Languages {
					langSeconds[l.Name] += l.Percent / 100 * dayTotal
				}
				for _, c := range d.Categories {
					catSeconds[c.Name] += c.Percent / 100 * dayTotal
				}
			}
			if bestDay == nil || dayTotal > bestDay.GrandTotal.TotalSeconds {
				bestDay = d
			}
		}

		avgSeconds := 0.0
		if activeDays > 0 {
			avgSeconds = totalSeconds / float64(activeDays)
		}

		best := map[string]any{"date": "—", "time": "—", "date_iso": "", "seconds": int64(0)}
		if bestDay != nil && len(days) > 0 {
			best = map[string]any{
				"date":     fmtWakaDate(bestDay.Range.Date),
				"time":     fmtWakaTime(int64(math.Round(bestDay.GrandTotal.TotalSeconds))),
				"date_iso": bestDay.Range.Date,
				"seconds":  int64(math.Round(bestDay.GrandTotal.TotalSeconds)),
			}
		}
		if allTimeText == "" {
			allTimeText = fmtWakaTime(int64(math.Round(totalSeconds)))
		}
		if allTime.Data == nil || allTime.Data.TotalSeconds == nil {
			// Paritas TS: all_time_seconds jatuh ke total minggu ini bila
			// upstream tidak memberi total_seconds (walau text ada).
			allTimeSeconds = math.Round(totalSeconds)
		}

		return marshalJSON(map[string]any{
			"start":             fmtWakaDate(summaries.Start),
			"end":               fmtWakaDate(summaries.End),
			"start_date":        summaries.Start,
			"end_date":          summaries.End,
			"daily_avg":         fmtWakaTime(int64(math.Round(avgSeconds))),
			"daily_avg_seconds": int64(math.Round(avgSeconds)),
			"this_week":         fmtWakaTime(int64(math.Round(totalSeconds))),
			"this_week_seconds": int64(math.Round(totalSeconds)),
			"best_day":          best,
			"all_time":          allTimeText,
			"all_time_seconds":  int64(math.Round(allTimeSeconds)),
			"languages":         sortedPercents(langSeconds, 5),
			"categories":        sortedPercents(catSeconds, 0),
		})
	})
	if err != nil {
		s.markNeg("wakatime:stats", err)
		writeBytes(w, http.StatusBadGateway, []byte(`{"error":"wakatime upstream unavailable"}`), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(900))
}

// =====================================================================
// spotify
// =====================================================================

type spotifyResponse struct {
	IsPlaying  bool    `json:"isPlaying"`
	Configured bool    `json:"configured"`
	Reason     string  `json:"reason,omitempty"`
	Title      string  `json:"title"`
	Artist     string  `json:"artist"`
	Album      string  `json:"album"`
	AlbumArt   *string `json:"albumArt"`
	SongURL    string  `json:"songUrl"`
	Progress   *int    `json:"progress"`
	Duration   *int    `json:"duration"`

	// includeProgress membedakan cabang playing (TS selalu mengirim
	// progress/duration, null bila upstream kosong) dari cabang recent
	// (TS tidak mengirim keduanya sama sekali).
	includeProgress bool `json:"-"`
	// includeTrack menandai cabang playing/recent yang berhasil membaca
	// track: TS selalu menyertakan title/artist/album/albumArt/songUrl
	// di cabang itu — termasuk saat nama/artis upstream kosong ("").
	includeTrack bool `json:"-"`
}

// MarshalJSON meniru persis kunci per cabang di route TS: cabang
// playing/recent selalu menyertakan album/albumArt/songUrl (null bila
// kosong); progress+duration hanya di cabang playing.
func (s spotifyResponse) MarshalJSON() ([]byte, error) {
	m := map[string]any{
		"isPlaying":  s.IsPlaying,
		"configured": s.Configured,
	}
	if s.Reason != "" {
		m["reason"] = s.Reason
	}
	if s.includeTrack || s.Title != "" || s.Artist != "" {
		m["title"] = s.Title
		m["artist"] = s.Artist
		m["album"] = s.Album
		var art any
		if s.AlbumArt != nil {
			art = *s.AlbumArt
		}
		m["albumArt"] = art
		m["songUrl"] = s.SongURL
	}
	if s.includeProgress {
		var prog, dur any
		if s.Progress != nil {
			prog = *s.Progress
		}
		if s.Duration != nil {
			dur = *s.Duration
		}
		m["progress"] = prog
		m["duration"] = dur
	}
	return json.Marshal(m)
}

type spotifyTrack struct {
	Name       *string `json:"name"`
	DurationMs *int    `json:"duration_ms"`
	Artists    []struct {
		Name string `json:"name"`
	} `json:"artists"`
	Album *struct {
		Name   string `json:"name"`
		Images []struct {
			URL string `json:"url"`
		} `json:"images"`
	} `json:"album"`
	ExternalURLs *struct {
		Spotify string `json:"spotify"`
	} `json:"external_urls"`
}

func spotifyArtistString(t *spotifyTrack) string {
	if t == nil || t.Artists == nil {
		return "Unknown"
	}
	names := []string{}
	for _, a := range t.Artists {
		names = append(names, a.Name)
	}
	return strings.Join(names, ", ")
}

func spotifyFields(t *spotifyTrack) (title, album string, art *string, song string, duration *int) {
	if t == nil {
		return "", "", nil, "", nil
	}
	if t.Name != nil {
		title = *t.Name
	}
	if t.Album != nil {
		album = t.Album.Name
		if len(t.Album.Images) > 0 && t.Album.Images[0].URL != "" {
			u := t.Album.Images[0].URL
			art = &u
		}
	}
	if t.ExternalURLs != nil {
		song = t.ExternalURLs.Spotify
	}
	duration = t.DurationMs
	return
}

func (s *Server) spotifyAccessToken(ctx context.Context, clientID, clientSecret, refreshToken string) (string, error) {
	s.tokenMu.Lock()
	if s.spotToken != "" && s.spotTokenFor == refreshToken && time.Now().Before(s.spotExpiry) {
		tok := s.spotToken
		s.tokenMu.Unlock()
		return tok, nil
	}
	s.tokenMu.Unlock()

	form := url.Values{}
	form.Set("grant_type", "refresh_token")
	form.Set("refresh_token", refreshToken)

	cctx, cancel := withTimeout(ctx, 10*time.Second)
	defer cancel()
	status, body, err := s.doUpstream(cctx, http.MethodPost,
		strings.TrimRight(s.spotifyAccountBase, "/")+"/api/token",
		map[string]string{
			"Content-Type":  "application/x-www-form-urlencoded",
			"Authorization": "Basic " + base64.StdEncoding.EncodeToString([]byte(clientID+":"+clientSecret)),
		},
		[]byte(form.Encode()))
	if err != nil {
		return "", err
	}
	if !is2xx(status) {
		return "", fmt.Errorf("spotify token → HTTP %d", status)
	}
	var tok struct {
		AccessToken *string `json:"access_token"`
		ExpiresIn   *int    `json:"expires_in"`
	}
	if err := json.Unmarshal(body, &tok); err != nil || tok.AccessToken == nil || *tok.AccessToken == "" {
		return "", fmt.Errorf("spotify token response invalid")
	}
	expiresIn := 3600
	cacheable := true
	if tok.ExpiresIn != nil {
		if *tok.ExpiresIn <= 60 {
			// Umur token tak masuk akal/pendek: jangan di-cache, dan
			// evikt token lama untuk refresh token yang sama.
			cacheable = false
			s.tokenMu.Lock()
			if s.spotTokenFor == refreshToken {
				s.spotToken = ""
				s.spotExpiry = time.Time{}
			}
			s.tokenMu.Unlock()
		} else {
			expiresIn = *tok.ExpiresIn
		}
	}
	if cacheable {
		s.tokenMu.Lock()
		s.spotToken = *tok.AccessToken
		s.spotTokenFor = refreshToken
		s.spotExpiry = time.Now().Add(time.Duration(expiresIn-60) * time.Second)
		s.tokenMu.Unlock()
	}
	return *tok.AccessToken, nil
}

func (s *Server) fetchSpotify(ctx context.Context, clientID, clientSecret, refreshToken string) (spotifyResponse, error) {
	token, err := s.spotifyAccessToken(ctx, clientID, clientSecret, refreshToken)
	if err != nil {
		return spotifyResponse{}, err
	}
	headers := map[string]string{"Authorization": "Bearer " + token}

	// 1) Sedang diputar?
	nowCtx, cancel := withTimeout(ctx, 10*time.Second)
	status, body, err := s.doUpstream(nowCtx, http.MethodGet,
		strings.TrimRight(s.spotifyAPIBase, "/")+"/v1/me/player/currently-playing", headers, nil)
	cancel()
	// Error jaringan/timeout = upstream_error (paritas TS yang throw);
	// status non-200 (204 = tidak ada yang diputar, dst.) fallthrough.
	if err != nil {
		return spotifyResponse{}, err
	}
	if status == 200 && len(body) > 0 {
		var now struct {
			IsPlaying  bool          `json:"is_playing"`
			ProgressMs *int          `json:"progress_ms"`
			Item       *spotifyTrack `json:"item"`
		}
		if err := json.Unmarshal(body, &now); err == nil && now.IsPlaying && now.Item != nil {
			title, album, art, song, dur := spotifyFields(now.Item)
			return spotifyResponse{
				IsPlaying: true, Configured: true,
				Title: title, Artist: spotifyArtistString(now.Item), Album: album,
				AlbumArt: art, SongURL: song, Progress: now.ProgressMs, Duration: dur,
				includeProgress: true, includeTrack: true,
			}, nil
		}
	}

	// 2) Terakhir diputar.
	recentCtx, cancel2 := withTimeout(ctx, 10*time.Second)
	status, body, err = s.doUpstream(recentCtx, http.MethodGet,
		strings.TrimRight(s.spotifyAPIBase, "/")+"/v1/me/player/recently-played?limit=1", headers, nil)
	cancel2()
	if err != nil {
		return spotifyResponse{}, err
	}
	if !is2xx(status) || len(body) == 0 {
		return spotifyResponse{IsPlaying: false, Configured: true}, nil
	}
	var recent struct {
		Items []struct {
			Track *spotifyTrack `json:"track"`
		} `json:"items"`
	}
	if err := json.Unmarshal(body, &recent); err != nil || len(recent.Items) == 0 || recent.Items[0].Track == nil {
		return spotifyResponse{IsPlaying: false, Configured: true}, nil
	}
	track := recent.Items[0].Track
	title, album, art, song, _ := spotifyFields(track)
	return spotifyResponse{
		IsPlaying: false, Configured: true,
		Title: title, Artist: spotifyArtistString(track), Album: album,
		AlbumArt: art, SongURL: song, includeTrack: true,
	}, nil
}

func (s *Server) spotify(w http.ResponseWriter, r *http.Request) {
	clientID := s.cfg.SpotifyClientID
	clientSecret := s.cfg.SpotifyClientSecret
	refreshToken := s.cfg.SpotifyRefreshToken

	if clientID == "" || clientSecret == "" || refreshToken == "" {
		writeBytes(w, http.StatusOK, []byte(`{"isPlaying":false,"configured":false,"reason":"missing_env"}`), noStore)
		return
	}

	if s.negHit(r.Context(), "spotify:now") {
		writeBytes(w, http.StatusOK, []byte(`{"isPlaying":false,"configured":false,"reason":"upstream_error"}`), noStore)
		return
	}
	body, err := s.cached(r.Context(), "spotify:now", 30*time.Second, func(ctx context.Context) ([]byte, error) {
		data, err := s.fetchSpotify(ctx, clientID, clientSecret, refreshToken)
		if err != nil {
			return nil, err
		}
		return marshalJSON(data)
	})
	if err != nil {
		s.markNeg("spotify:now", err)
		writeBytes(w, http.StatusOK, []byte(`{"isPlaying":false,"configured":false,"reason":"upstream_error"}`), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, noStore)
}

// =====================================================================
// router-usage (OpenRouter Analytics API)
// =====================================================================

type routerUsage struct {
	Days             int     `json:"days"`
	PromptTokens     float64 `json:"promptTokens"`
	CompletionTokens float64 `json:"completionTokens"`
	TotalTokens      float64 `json:"totalTokens"`
	Cost             float64 `json:"cost"`
	Requests         float64 `json:"requests"`
	UpdatedAt        *string `json:"updatedAt"`
	Configured       bool    `json:"configured"`
}

const routerUsageDays = 30

func unconfiguredUsage() routerUsage {
	return routerUsage{Days: routerUsageDays, Configured: false}
}

func usageNumber(v any) float64 {
	switch n := v.(type) {
	case float64:
		return n
	case string:
		f, _ := strconv.ParseFloat(strings.TrimSpace(n), 64)
		return f
	default:
		return 0
	}
}

func (s *Server) fetchOpenRouterUsage(ctx context.Context, apiKey string) (routerUsage, error) {
	end := time.Now().UTC()
	start := end.AddDate(0, 0, -routerUsageDays)
	payload, _ := json.Marshal(map[string]any{
		"metrics":     []string{"total_usage", "tokens_prompt", "tokens_completion", "tokens_total", "request_count"},
		"granularity": "day",
		"time_range": map[string]string{
			"start": start.Format("2006-01-02T15:04:05.000Z"),
			"end":   end.Format("2006-01-02T15:04:05.000Z"),
		},
		"limit": routerUsageDays + 1,
	})

	cctx, cancel := withTimeout(ctx, 15*time.Second)
	defer cancel()
	status, body, err := s.doUpstream(cctx, http.MethodPost,
		strings.TrimRight(s.openRouterBase, "/")+"/api/v1/analytics/query",
		map[string]string{
			"Authorization": "Bearer " + apiKey,
			"Content-Type":  "application/json",
		}, payload)
	if err != nil {
		return unconfiguredUsage(), err
	}
	if !is2xx(status) {
		return unconfiguredUsage(), fmt.Errorf("openrouter analytics → HTTP %d", status)
	}

	var parsed struct {
		Data *struct {
			Data []map[string]any `json:"data"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return unconfiguredUsage(), err
	}

	out := unconfiguredUsage()
	if parsed.Data != nil {
		for _, row := range parsed.Data.Data {
			out.PromptTokens += usageNumber(row["tokens_prompt"])
			out.CompletionTokens += usageNumber(row["tokens_completion"])
			out.TotalTokens += usageNumber(row["tokens_total"])
			out.Cost += usageNumber(row["total_usage"])
			out.Requests += usageNumber(row["request_count"])

			day := ""
			if v, ok := row["date__day"].(string); ok && v != "" {
				day = v
			} else if v, ok := row["created_at__day"].(string); ok {
				day = v
			}
			if day != "" && (out.UpdatedAt == nil || day > *out.UpdatedAt) {
				updated := day
				out.UpdatedAt = &updated
			}
		}
	}
	out.Configured = true
	return out, nil
}

func (s *Server) routerUsage(w http.ResponseWriter, r *http.Request) {
	apiKey := s.cfg.OpenRouterManagementKey
	if apiKey == "" {
		writeJSON(w, http.StatusOK, unconfiguredUsage())
		return
	}
	key := fmt.Sprintf("openrouter:usage:%dd", routerUsageDays)
	if s.negHit(r.Context(), key) {
		writeJSON(w, http.StatusOK, unconfiguredUsage())
		return
	}
	body, err := s.cached(r.Context(), key, 1800*time.Second, func(ctx context.Context) ([]byte, error) {
		usage, err := s.fetchOpenRouterUsage(ctx, apiKey)
		if err != nil {
			return nil, err
		}
		return marshalJSON(usage)
	})
	if err != nil {
		s.markNeg(key, err)
		writeJSON(w, http.StatusOK, unconfiguredUsage())
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(1800))
}
