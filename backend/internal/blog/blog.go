// Package blog membaca & mengurai artikel MDX dari folder content/blog.
//
// Ini padanan lib/blog.ts (gray-matter) versi Go, ditulis hanya dengan
// stdlib: frontmatter yang benar-benar dipakai situs ini hanyalah
// title/description/date/tags/published — parser sengaja dibuat cukup
// untuk format tersebut (termasuk tags inline ["a", "b"] dan list "- item").
package blog

import (
	"math"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

// PostMeta adalah metadata satu artikel — bentuk JSON-nya sama persis
// dengan PostMeta di lib/blog.ts.
type PostMeta struct {
	Slug        string   `json:"slug"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	Date        string   `json:"date"`
	Tags        []string `json:"tags"`
	Published   bool     `json:"published"`
	ReadTime    int      `json:"readTime"`
	Locale      string   `json:"locale"`
	// AvailableLocales adalah varian terbit slug ini ("en"/"id") —
	// sama seperti field opsional di lib/blog.ts.
	AvailableLocales []string `json:"availableLocales"`
}

// Store membaca artikel dari satu folder.
type Store struct {
	Dir string // mis. "content/blog"

	// cache menyimpan hasil parse per path file. mu hanya melindungi
	// map; entri di dalamnya tidak pernah termutasi setelah terbit
	// karena semua nilai yang keluar adalah hasil clone.
	// Keduanya sengaja boleh nol (zero value tetap bisa dipakai):
	// map diinisialisasi malas di bawah mu saat entri pertama masuk.
	mu    sync.Mutex
	cache map[string]cachedPost
}

// cachedPost adalah satu entri cache hasil parse satu file.
// modTime+size dari stat dipakai untuk memvalidasi entri pada
// setiap panggilan, supaya perubahan file selalu terbaca segar.
type cachedPost struct {
	modTime time.Time
	size    int64
	meta    PostMeta
}

// clonePostMeta menyalin nilai meta beserta slice Tags dan
// AvailableLocales-nya, agar pemanggil — termasuk GetLocale yang
// mengisi AvailableLocales — tidak bisa memutasi entri cache
// lewat slice yang sama.
func clonePostMeta(m PostMeta) PostMeta {
	if m.Tags != nil {
		tags := make([]string, len(m.Tags))
		copy(tags, m.Tags)
		m.Tags = tags
	}
	if m.AvailableLocales != nil {
		locales := make([]string, len(m.AvailableLocales))
		copy(locales, m.AvailableLocales)
		m.AvailableLocales = locales
	}
	return m
}

// NewStore membuat store untuk folder content/blog.
func NewStore(dir string) *Store {
	return &Store{Dir: dir}
}

// slugRe sama dengan validasi versi TS: hanya huruf/angka/strip.
var slugRe = regexp.MustCompile(`^[a-zA-Z0-9-]+$`)

// ValidSlug memeriksa slug aman untuk nama file.
func ValidSlug(slug string) bool {
	return slugRe.MatchString(slug)
}

// filePathForDir mengubah slug menjadi path file di dir tertentu,
// menolak traversal (padanan pengecekan startsWith di versi TS).
func (s *Store) filePathForDir(dir, slug string) (string, bool) {
	if !ValidSlug(slug) {
		return "", false
	}
	dir = filepath.Clean(dir)
	full := filepath.Join(dir, slug+".mdx")
	rel, err := filepath.Rel(dir, full)
	if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(os.PathSeparator)) {
		return "", false
	}
	return full, true
}

// idDir adalah folder varian Indonesia (content/blog/id) — padanan
// LOCALE_DIRS di lib/blog.ts.
func (s *Store) idDir() string {
	return filepath.Join(s.Dir, "id")
}

func (s *Store) getAt(dir, slug, locale string) (*PostMeta, bool) {
	path, ok := s.filePathForDir(dir, slug)
	if !ok {
		return nil, false
	}
	// Stat segar di setiap panggilan (padanan statSync di lib/blog.ts):
	// kegagalan stat sama dengan kegagalan ReadFile dulu — tidak ada,
	// tidak mengisi cache. Cache hanya dipakai bila size dan ModTime
	// entri sama persis dengan stat sekarang.
	info, err := os.Stat(path)
	if err != nil {
		return nil, false
	}
	s.mu.Lock()
	if ent, hit := s.cache[path]; hit && ent.size == info.Size() && ent.modTime.Equal(info.ModTime()) {
		meta := clonePostMeta(ent.meta)
		s.mu.Unlock()
		return &meta, true
	}
	s.mu.Unlock()

	// Kunci sengaja dilepas selama baca+parse: dua goroutine bisa sama-
	// sama parse file yang sama, tapi entri yang tersimpan divalidasi
	// stat lagi di panggilan berikutnya sehingga hasil dobel tidak
	// pernah basi.
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, false
	}
	meta, found := parsePost(slug, string(raw), locale)
	if !found {
		return nil, false
	}
	s.mu.Lock()
	if s.cache == nil {
		s.cache = make(map[string]cachedPost)
	}
	s.cache[path] = cachedPost{
		modTime: info.ModTime(),
		size:    info.Size(),
		meta:    clonePostMeta(*meta),
	}
	s.mu.Unlock()
	cloned := clonePostMeta(*meta)
	return &cloned, true
}

// GetLocale memilih varian seperti pickVariant di lib/blog.ts: EN
// adalah basis bahasa sumber; locale id mengambil varian ID yang
// terbit dan selain itu fallback EN. AvailableLocales diisi varian
// yang terbit.
func (s *Store) GetLocale(slug, locale string) (*PostMeta, bool) {
	en, enOK := s.getAt(s.Dir, slug, "en")
	idPost, idOK := s.getAt(s.idDir(), slug, "id")
	available := []string{}
	if enOK && en.Published {
		available = append(available, "en")
	}
	if idOK && idPost.Published {
		available = append(available, "id")
	}
	var chosen *PostMeta
	if locale == "id" {
		switch {
		case idOK && idPost.Published:
			chosen = idPost
		case enOK:
			chosen = en
		case idOK:
			chosen = idPost
		}
	} else {
		switch {
		case enOK:
			chosen = en
		case idOK:
			chosen = idPost
		}
	}
	if chosen == nil {
		return nil, false
	}
	chosen.AvailableLocales = available
	return chosen, true
}

// Get membaca satu artikel berdasarkan slug (termasuk yang belum published).
// Mengembalikan (nil, false) bila slug invalid atau file tidak ada.
func (s *Store) Get(slug string) (*PostMeta, bool) {
	return s.GetLocale(slug, "en")
}

func (s *Store) listSlugs(dir string) []string {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil
	}
	slugs := []string{}
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".mdx") {
			continue
		}
		slugs = append(slugs, strings.TrimSuffix(e.Name(), ".mdx"))
	}
	return slugs
}

// ListLocale mengembalikan semua artikel yang published untuk locale
// diminta, terbaru dulu (padanan getAllPosts(locale)). Folder tidak
// ada → slice kosong (bukan nil) supaya JSON selalu [] dan tidak
// pernah null.
func (s *Store) ListLocale(locale string) []PostMeta {
	seen := map[string]bool{}
	out := []PostMeta{}
	for _, slug := range append(s.listSlugs(s.Dir), s.listSlugs(s.idDir())...) {
		if seen[slug] {
			continue
		}
		seen[slug] = true
		if meta, ok := s.GetLocale(slug, locale); ok && meta.Published {
			out = append(out, *meta)
		}
	}
	// Versi TS mengurutkan hanya berdasarkan string tanggal. Kita tambahkan
	// tie-break slug agar urutan deterministik bila tanggal sama.
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Date != out[j].Date {
			return out[i].Date > out[j].Date
		}
		return out[i].Slug < out[j].Slug
	})
	return out
}

// List mengembalikan semua artikel EN yang published (kompatibilitas).
func (s *Store) List() []PostMeta {
	return s.ListLocale("en")
}

// parsePost mengurai frontmatter --- ... --- dan menghitung readTime
// dari isi artikel (200 kata/menit, minimum 1 — sama seperti lib/blog.ts).
func parsePost(slug, raw, locale string) (*PostMeta, bool) {
	frontmatter, body, hasFM := splitFrontmatter(raw)
	if !hasFM {
		// gray-matter menerima file tanpa frontmatter (semua field kosong,
		// published=true). Pertahankan perilaku itu.
		frontmatter = ""
		body = raw
	}

	meta := &PostMeta{
		Slug:      slug,
		Tags:      []string{},
		Published: true,
		Locale:    locale,
	}
	if hasFM {
		parseFrontmatter(frontmatter, meta)
	}
	meta.ReadTime = readTimeMinutes(body)
	return meta, true
}

// splitFrontmatter memisahkan blok --- ... --- di awal file.
func splitFrontmatter(raw string) (frontmatter string, body string, ok bool) {
	normalized := strings.ReplaceAll(raw, "\r\n", "\n")
	if !strings.HasPrefix(normalized, "---\n") {
		return "", raw, false
	}
	rest := normalized[len("---\n"):]
	// Cari baris penutup yang isinya persis "---".
	idx := strings.Index(rest, "\n---\n")
	if idx < 0 {
		if strings.HasSuffix(rest, "\n---") {
			return rest[:len(rest)-len("\n---")], "", true
		}
		return "", raw, false
	}
	return rest[:idx], rest[idx+len("\n---\n"):], true
}

func parseFrontmatter(fm string, meta *PostMeta) {
	var currentKey string
	for _, line := range strings.Split(fm, "\n") {
		if strings.HasPrefix(line, "  - ") || strings.HasPrefix(line, "- ") {
			// Item list YAML di bawah key sebelumnya (mis. tags: lalu "- x").
			item := unquote(strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(line), "-")))
			if currentKey == "tags" && item != "" {
				meta.Tags = append(meta.Tags, item)
			}
			continue
		}
		currentKey = ""
		key, value, found := strings.Cut(line, ":")
		if !found {
			continue
		}
		key = strings.TrimSpace(key)
		value = strings.TrimSpace(value)
		currentKey = key

		switch key {
		case "title":
			meta.Title = unquote(value)
		case "description":
			meta.Description = unquote(value)
		case "date":
			meta.Date = unquote(value)
		case "tags":
			if strings.HasPrefix(value, "[") {
				meta.Tags = parseInlineList(value)
				currentKey = ""
			}
			// tags kosong tanpa nilai = list block di baris berikutnya.
		case "published":
			// Semantik gray-matter/js-yaml (schema YAML 1.2 core): hanya
			// boolean false|False|FALSE tanpa quote yang mematikan;
			// "no"/"off" adalah string biasa di js-yaml (tetap published),
			// dan string "false" ter-quote juga tetap true di versi TS.
			meta.Published = parseYAMLBool(value, true)
		}
	}
	if meta.Tags == nil {
		meta.Tags = []string{}
	}
}

// parseYAMLBool mengurai boolean YAML 1.1 (js-yaml) tanpa quote.
// Nilai ter-quote adalah string, bukan boolean — kembalikan def.
func parseYAMLBool(value string, def bool) bool {
	v := strings.TrimSpace(value)
	if len(v) >= 2 && (v[0] == '"' || v[0] == '\'') {
		return def
	}
	// Buang komentar inline " # ..." untuk nilai pendek seperti published.
	if idx := strings.Index(v, " #"); idx >= 0 {
		v = strings.TrimSpace(v[:idx])
	}
	switch v {
	case "false", "False", "FALSE":
		return false
	case "true", "True", "TRUE":
		return true
	default:
		return def
	}
}

// parseInlineList mengurai ["Arch Linux", "Hyprland"] atau [a, b].
func parseInlineList(value string) []string {
	value = strings.TrimSpace(value)
	value = strings.TrimPrefix(value, "[")
	value = strings.TrimSuffix(value, "]")
	out := []string{}
	for _, part := range splitCommaRespectingQuotes(value) {
		item := unquote(strings.TrimSpace(part))
		if item != "" {
			out = append(out, item)
		}
	}
	return out
}

// splitCommaRespectingQuotes memecah berdasarkan koma di luar tanda kutip.
func splitCommaRespectingQuotes(s string) []string {
	var parts []string
	var cur strings.Builder
	var quote byte // 0 = di luar quote, selain itu karakter quote aktif
	for i := 0; i < len(s); i++ {
		c := s[i]
		switch {
		case quote != 0:
			cur.WriteByte(c)
			if c == quote {
				quote = 0
			}
		case c == '"' || c == '\'':
			quote = c
			cur.WriteByte(c)
		case c == ',':
			parts = append(parts, cur.String())
			cur.Reset()
		default:
			cur.WriteByte(c)
		}
	}
	if strings.TrimSpace(cur.String()) != "" || len(parts) > 0 {
		parts = append(parts, cur.String())
	}
	return parts
}

// unquote melepaskan satu pasang quote pembungkus ("..." atau '...').
func unquote(v string) string {
	v = strings.TrimSpace(v)
	if len(v) >= 2 {
		if (v[0] == '"' && v[len(v)-1] == '"') || (v[0] == '\'' && v[len(v)-1] == '\'') {
			return v[1 : len(v)-1]
		}
	}
	return v
}

func readTimeMinutes(body string) int {
	words := len(strings.Fields(body))
	rt := int(math.Ceil(float64(words) / 200.0))
	if rt < 1 {
		rt = 1
	}
	return rt
}
