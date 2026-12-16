import { readFileSync } from "fs";
import { join } from "path";
import { ARCHIVE_BOOKS } from "@/data/books";
import type { BookStatus, CatalogBook } from "@/data/books";

// URL cover ukuran sedang (-M) dari OpenLibrary — pola yang sama persis
// dengan route /api/now-reading, supaya halaman katalog dan widget selalu
// menunjuk gambar yang sama untuk ISBN yang sama.
export function coverUrlFor(isbn?: string): string | null {
  const clean = isbn?.trim();
  if (!clean) return null;
  return `https://covers.openlibrary.org/b/isbn/${clean}-M.jpg`;
}

// Resolver murni tautan cover ke Wikipedia: locale halaman didahulukan,
// lalu bahasa lain sebagai fallback karena tidak semua buku punya artikel
// di kedua bahasa (mis. Atomic Habits tidak ada artikel Indonesianya).
// Bila dua slug absen, cover tetap bisa diklik menuju pencarian Wikipedia
// locale tujuan, bukan tautan mati. Fungsi ini tidak melakukan jaringan.
export function wikipediaUrl(book: CatalogBook, locale: string): string {
  const candidates =
    locale === "id"
      ? [
          { slug: book.wikipediaId, lang: "id" },
          { slug: book.wikipediaEn, lang: "en" },
        ]
      : [
          { slug: book.wikipediaEn, lang: "en" },
          { slug: book.wikipediaId, lang: "id" },
        ];
  for (const { slug, lang } of candidates) {
    const clean = slug?.trim();
    if (clean) {
      return `https://${lang}.wikipedia.org/wiki/${encodeURI(clean)}`;
    }
  }
  return `https://${locale}.wikipedia.org/w/index.php?search=${encodeURIComponent(book.title)}`;
}

// Validasi payload content/now-reading.json mentah di batas file: JSON dari
// disk tidak dipercaya tipenya. Title/author wajib string non-kosong dan
// progress wajib angka (di-clamp 0-100); isbn/url/wikipedia_en/wikipedia_id
// hanya dipakai bila string non-kosong. Hasil tidak valid menjadi null agar
// pemanggil cukup melewati buku hari ini, bukan crash halaman.
export function parseCurrentBook(raw: unknown): CatalogBook | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const data = raw as Record<string, unknown>;
  const title = typeof data.title === "string" ? data.title.trim() : "";
  const author = typeof data.author === "string" ? data.author.trim() : "";
  if (!title || !author) return null;

  const progressRaw = data.progress;
  if (typeof progressRaw !== "number" || !Number.isFinite(progressRaw)) {
    return null;
  }
  const progress = Math.min(100, Math.max(0, progressRaw));

  const isbn =
    typeof data.isbn === "string" && data.isbn.trim() !== ""
      ? data.isbn.trim()
      : undefined;
  const url =
    typeof data.url === "string" && data.url.trim() !== ""
      ? data.url.trim()
      : undefined;
  const wikipediaEn =
    typeof data.wikipedia_en === "string" && data.wikipedia_en.trim() !== ""
      ? data.wikipedia_en.trim()
      : undefined;
  const wikipediaId =
    typeof data.wikipedia_id === "string" && data.wikipedia_id.trim() !== ""
      ? data.wikipedia_id.trim()
      : undefined;

  return {
    title,
    author,
    status: "reading",
    progress,
    ...(isbn ? { isbn } : {}),
    ...(url ? { url } : {}),
    ...(wikipediaEn ? { wikipediaEn } : {}),
    ...(wikipediaId ? { wikipediaId } : {}),
  };
}

// Mengelompokkan katalog per status sambil menjaga urutan sumber di dalam
// tiap grup — urutan file arsip adalah urutan tampil.
export function groupBooksByStatus(
  books: CatalogBook[],
): Record<BookStatus, CatalogBook[]> {
  const grouped: Record<BookStatus, CatalogBook[]> = {
    reading: [],
    finished: [],
    "on-hold": [],
  };
  for (const book of books) {
    grouped[book.status].push(book);
  }
  return grouped;
}

// Katalog lengkap untuk halaman /books: buku yang sedang dibaca dari
// content/now-reading.json (cwd sama seperti route /api/now-reading)
// digabung dengan arsip buku dari ARCHIVE_BOOKS, dengan buku hari ini
// di urutan pertama bila ada. File tidak terbaca atau isinya tidak
// valid berarti tidak ada buku hari ini — arsip tetap tampil.
export function getCatalogBooks(): CatalogBook[] {
  let current: CatalogBook | null = null;
  try {
    const raw = readFileSync(
      join(process.cwd(), "content/now-reading.json"),
      "utf8",
    );
    current = parseCurrentBook(JSON.parse(raw) as unknown);
  } catch {
    current = null;
  }
  return current ? [current, ...ARCHIVE_BOOKS] : [...ARCHIVE_BOOKS];
}
