// Katalog buku pemilik web: satu buku yang sedang dibaca hidup di
// content/now-reading.json (sumber widget + backend Go, jangan dipindah ke
// sini), sedangkan riwayat selesai dan yang berhenti di tengah adalah arsip
// tertik yang diedit manual lewat file ini. Status reading sengaja tidak
// bisa masuk arsip (ArchiveBookStatus) supaya dua sumber tidak pernah
// berebut menyatakan buku yang sama.

export type BookStatus = "reading" | "finished" | "on-hold";

export type ArchiveBookStatus = "finished" | "on-hold";

export interface CatalogBook {
  title: string;
  author: string;
  status: BookStatus;
  isbn?: string;
  url?: string;
  // Persen 0-100 untuk reading dan on-hold, bila diketahui.
  progress?: number;
  // Teks bebas tempat berhenti untuk on-hold, misalnya "Bab 5".
  stoppedAt?: string;
  // Bulan selesai dibaca format "YYYY-MM" untuk finished.
  finishedAt?: string;
}

// Bentuk entri arsip sama dengan CatalogBook, tetapi status reading
// mustahil dinyatakan di sini oleh compiler.
export interface ArchiveBookEntry extends Omit<CatalogBook, "status"> {
  status: ArchiveBookStatus;
}

// Cara menambah buku: salin satu contoh di bawah sebagai entri baru, isi
// field secukupnya (isbn/url/progress/stoppedAt/finishedAt semua opsional).
// Buku yang sedang dibaca JANGAN ditambah di sini — statusnya berasal dari
// content/now-reading.json.
//
// Contoh finished:
// { title: "Contoh Buku Selesai", author: "Nama Penulis", status: "finished", isbn: "9780000000000", finishedAt: "2026-01" }
//
// Contoh on-hold:
// { title: "Contoh Buku Berhenti", author: "Nama Penulis", status: "on-hold", stoppedAt: "Bab 5", progress: 30 }
export const ARCHIVE_BOOKS: ArchiveBookEntry[] = [];
