package blog

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func writePost(t *testing.T, dir, name, content string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(dir, name), []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestListMengurutkanDanMenyaringDraft(t *testing.T) {
	dir := t.TempDir()
	writePost(t, dir, "lama.mdx", "---\ntitle: \"Lama\"\ndescription: \"d\"\ndate: \"2024-01-01\"\ntags: [\"A\", \"B\"]\npublished: true\n---\nisi satu dua tiga\n")
	writePost(t, dir, "baru.mdx", "---\ntitle: Baru\ndescription: d2\ndate: 2026-01-15\ntags:\n  - Linux\n  - Go\npublished: true\n---\n"+strings.Repeat("kata ", 250))
	writePost(t, dir, "draft.mdx", "---\ntitle: Draft\ndate: \"2026-06-01\"\npublished: false\n---\ndraft\n")

	store := NewStore(dir)
	list := store.List()
	if len(list) != 2 {
		t.Fatalf("harus 2 artikel published, dapat %d", len(list))
	}
	if list[0].Slug != "baru" || list[1].Slug != "lama" {
		t.Errorf("urutan harus terbaru dulu: %+v", list)
	}
	// 250 kata → ceil(250/200) = 2 menit.
	if list[0].ReadTime != 2 {
		t.Errorf("readTime baru harus 2, dapat %d", list[0].ReadTime)
	}
	if len(list[0].Tags) != 2 || list[0].Tags[0] != "Linux" {
		t.Errorf("tags block-list salah: %v", list[0].Tags)
	}
	if len(list[1].Tags) != 2 || list[1].Tags[1] != "B" {
		t.Errorf("tags inline salah: %v", list[1].Tags)
	}
}

func TestGetMenolakTraversalDanSlugAneh(t *testing.T) {
	dir := t.TempDir()
	store := NewStore(dir)
	for _, slug := range []string{"../secret", "..%2fetc", "a/b", "", "spasi slug", "titik.slug"} {
		if _, ok := store.Get(slug); ok {
			t.Errorf("slug %q harus ditolak", slug)
		}
	}
	if _, ok := store.Get("tidak-ada"); ok {
		t.Error("file tidak ada harus not found")
	}
}

func TestTanpaFrontmatterDianggapPublished(t *testing.T) {
	dir := t.TempDir()
	writePost(t, dir, "polos.mdx", "# Judul\n\nisi biasa\n")
	store := NewStore(dir)
	meta, ok := store.Get("polos")
	if !ok || !meta.Published || meta.ReadTime != 1 {
		t.Errorf("harusnya published readTime 1, dapat %+v ok=%v", meta, ok)
	}
}

func TestFolderTidakAdaMengembalikanSliceKosongBukanNil(t *testing.T) {
	store := NewStore(filepath.Join(t.TempDir(), "tidak-ada"))
	list := store.List()
	if list == nil || len(list) != 0 {
		t.Errorf("harus slice kosong non-nil (JSON []), dapat %#v", list)
	}
}

func TestPublishedVarianYAML(t *testing.T) {
	dir := t.TempDir()
	cases := map[string]bool{
		"a.mdx": true,  // published: true
		"b.mdx": false, // published: false
		"c.mdx": false, // published: False
		"d.mdx": false, // published: FALSE
		"e.mdx": true,  // published: "false" (ter-quote = string, bukan boolean)
		"f.mdx": false, // published: false # draft
		"g.mdx": true,  // published: no (string di js-yaml, bukan boolean)
		"h.mdx": true,  // published: off (string di js-yaml)
	}
	bodies := map[string]string{
		"a.mdx": "published: true",
		"b.mdx": "published: false",
		"c.mdx": "published: False",
		"d.mdx": "published: FALSE",
		"e.mdx": "published: \"false\"",
		"f.mdx": "published: false # draft",
		"g.mdx": "published: no",
		"h.mdx": "published: off",
	}
	for name, body := range bodies {
		writePost(t, dir, name, "---\ntitle: T\n"+body+"\n---\nisi\n")
	}
	store := NewStore(dir)
	for name, want := range cases {
		slug := strings.TrimSuffix(name, ".mdx")
		meta, ok := store.Get(slug)
		if !ok {
			t.Fatalf("%s tidak terbaca", name)
		}
		if meta.Published != want {
			t.Errorf("%s: published=%v, want %v", name, meta.Published, want)
		}
	}
}

func TestGetLocaleDanListLocale(t *testing.T) {
	root := t.TempDir()
	idDir := filepath.Join(root, "id")
	if err := os.MkdirAll(idDir, 0o755); err != nil {
		t.Fatal(err)
	}
	writePost(t, root, "dua-bahasa.mdx", "---\ntitle: \"English Title\"\ndate: \"2026-01-02\"\npublished: true\n---\nenglish body\n")
	writePost(t, idDir, "dua-bahasa.mdx", "---\ntitle: \"Judul Indonesia\"\ndate: \"2026-01-02\"\npublished: true\n---\nisi indonesia\n")
	writePost(t, root, "en-saja.mdx", "---\ntitle: \"Only English\"\ndate: \"2026-01-03\"\npublished: true\n---\nonly english\n")
	writePost(t, root, "draft-id.mdx", "---\ntitle: \"Fallback EN\"\ndate: \"2026-01-04\"\npublished: true\n---\nfallback\n")
	writePost(t, idDir, "draft-id.mdx", "---\ntitle: \"Draft ID\"\ndate: \"2026-01-04\"\npublished: false\n---\ndraft\n")
	writePost(t, idDir, "hanya-id.mdx", "---\ntitle: \"Hanya Indonesia\"\ndate: \"2026-01-05\"\npublished: true\n---\nhanya id\n")

	store := NewStore(root)

	meta, ok := store.GetLocale("dua-bahasa", "id")
	if !ok || meta.Locale != "id" || meta.Title != "Judul Indonesia" {
		t.Errorf("locale id harus memilih varian ID: %+v ok=%v", meta, ok)
	}
	if len(meta.AvailableLocales) != 2 {
		t.Errorf("availableLocales harus [en id]: %v", meta.AvailableLocales)
	}

	meta, ok = store.GetLocale("draft-id", "id")
	if !ok || meta.Locale != "en" || len(meta.AvailableLocales) != 1 {
		t.Errorf("ID draft harus fallback EN: %+v ok=%v", meta, ok)
	}

	meta, ok = store.GetLocale("hanya-id", "en")
	if !ok || meta.Locale != "id" || len(meta.AvailableLocales) != 1 {
		t.Errorf("slug hanya ID harus terjangkau dari en: %+v ok=%v", meta, ok)
	}

	listID := store.ListLocale("id")
	wantSlugs := []string{"hanya-id", "draft-id", "en-saja", "dua-bahasa"}
	wantLocales := []string{"id", "en", "en", "id"}
	if len(listID) != len(wantSlugs) {
		t.Fatalf("ListLocale(id) harus %d artikel: %+v", len(wantSlugs), listID)
	}
	for i := range wantSlugs {
		if listID[i].Slug != wantSlugs[i] || listID[i].Locale != wantLocales[i] {
			t.Errorf("ListLocale(id)[%d] = %s/%s, want %s/%s", i, listID[i].Slug, listID[i].Locale, wantSlugs[i], wantLocales[i])
		}
	}

	listEN := store.ListLocale("en")
	foundEN := false
	for _, p := range listEN {
		if p.Slug == "dua-bahasa" && p.Locale == "en" {
			foundEN = true
		}
	}
	if !foundEN {
		t.Errorf("ListLocale(en) harus memuat dua-bahasa varian EN: %+v", listEN)
	}
}
