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
}

// Store membaca artikel dari satu folder.
type Store struct {
	Dir string // mis. "content/blog"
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

// filePathFor mengubah slug menjadi path file, menolak traversal
// (padanan pengecekan startsWith(CONTENT_DIR + sep) di versi TS).
func (s *Store) filePathFor(slug string) (string, bool) {
	if !ValidSlug(slug) {
		return "", false
	}
	dir := filepath.Clean(s.Dir)
	full := filepath.Join(dir, slug+".mdx")
	rel, err := filepath.Rel(dir, full)
	if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(os.PathSeparator)) {
		return "", false
	}
	return full, true
}

// Get membaca satu artikel berdasarkan slug (termasuk yang belum published).
// Mengembalikan (nil, false) bila slug invalid atau file tidak ada.
func (s *Store) Get(slug string) (*PostMeta, bool) {
	path, ok := s.filePathFor(slug)
	if !ok {
		return nil, false
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, false
	}
	meta, found := parsePost(slug, string(raw))
	if !found {
		return nil, false
	}
	return meta, true
}

// List mengembalikan semua artikel yang published, terbaru dulu
// (padanan getAllPosts). Folder tidak ada → slice kosong (bukan nil)
// supaya JSON selalu [] dan tidak pernah null.
func (s *Store) List() []PostMeta {
	entries, err := os.ReadDir(s.Dir)
	if err != nil {
		return []PostMeta{}
	}
	out := []PostMeta{}
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".mdx") {
			continue
		}
		slug := strings.TrimSuffix(e.Name(), ".mdx")
		if meta, ok := s.Get(slug); ok && meta.Published {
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

// parsePost mengurai frontmatter --- ... --- dan menghitung readTime
// dari isi artikel (200 kata/menit, minimum 1 — sama seperti lib/blog.ts).
func parsePost(slug, raw string) (*PostMeta, bool) {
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
			// Semantik gray-matter/js-yaml: hanya boolean false (YAML 1.1:
			// false|False|FALSE|no|No|NO|off|Off|OFF, tanpa quote) yang
			// mematikan; string "false" ter-quote tetap true di versi TS.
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
	case "false", "False", "FALSE", "no", "No", "NO", "off", "Off", "OFF":
		return false
	case "true", "True", "TRUE", "yes", "Yes", "YES", "on", "On", "ON":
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
