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

// Validasi payload content/now-reading.json mentah di batas file: JSON dari
// disk tidak dipercaya tipenya. Title/author wajib string non-kosong dan
// progress wajib angka (di-clamp 0-100); isbn/url hanya dipakai bila string
// non-kosong. Hasil tidak valid menjadi null agar pemanggil cukup melewati
// buku hari ini, bukan crash halaman.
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

  return {
    title,
    author,
    status: "reading",
    progress,
    ...(isbn ? { isbn } : {}),
    ...(url ? { url } : {}),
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
