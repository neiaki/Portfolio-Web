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
