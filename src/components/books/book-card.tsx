"use client";

import { useState } from "react";
import { BookOpenText } from "lucide-react";
import type { CatalogBook } from "@/data/books";

export type BookCardLabels = {
  finished: string;
  finishedAt: string;
  stoppedAt: string;
  // Label tautan cover dari server; opsional agar pemanggil lama tanpa
  // label ini tetap memakai judul buku sebagai aria-label.
  wikipediaCover?: string;
};

type BookCardProps = {
  book: CatalogBook;
  // URL cover di-resolve server (lib/books memuat fs) — kartu client hanya
  // menampilkan hasilnya, bukan membaca file apa pun.
  coverUrl: string | null;
  // URL Wikipedia sudah di-resolve server sesuai locale halaman; kartu
  // hanya membungkus cover dengannya.
  wikipediaUrl: string;
  // finishedAt ("YYYY-MM") yang sudah diformat server sesuai locale.
  finishedAtDisplay?: string;
  // Label diteruskan sebagai string dari halaman server supaya kartu tidak
  // bergantung pada hook i18n client.
  labels: BookCardLabels;
};

// Bar progres dipakai reading dan on-hold dengan bentuk yang sama persis.
function ProgressBar({ progress }: { progress: number }) {
  return (
    <div className="mt-1 flex items-center gap-2">
      <div className="flex-1 h-1 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
      </div>
      <span className="text-[10px] text-muted-foreground shrink-0">{progress}%</span>
    </div>
  );
}

export function BookCard({ book, coverUrl, wikipediaUrl, finishedAtDisplay, labels }: BookCardProps) {
  // Bila cover gagal dimuat (mis. diblokir CSP/network), tampilkan
  // placeholder ikon — jangan ikon gambar rusak + teks alt yang terpotong.
  const [coverError, setCoverError] = useState(false);

  return (
    <div className="rounded-xl border border-border bg-card p-4 flex gap-3">
      <a
        href={wikipediaUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={labels.wikipediaCover ? `${labels.wikipediaCover}: ${book.title}` : book.title}
        className="shrink-0 transition-opacity hover:opacity-80"
      >
        {coverUrl && !coverError ? (
          // Host cover.openlibrary.org hanya diizinkan CSP; next/image
          // butuh remotePattern tambahan, jadi img polos mengikuti preseden
          // widget now-reading. Fallback onError tetap di dalam tautan.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={book.title}
            loading="lazy"
            decoding="async"
            onError={() => setCoverError(true)}
            className="h-24 w-[68px] rounded object-cover border border-border"
          />
        ) : (
          <div className="h-24 w-[68px] rounded border border-border bg-muted flex items-center justify-center">
            <BookOpenText className="h-6 w-6 text-muted-foreground" />
          </div>
        )}
      </a>
      <div className="flex flex-1 flex-col gap-1 min-w-0">
        {book.url ? (
          <a
            href={book.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-foreground hover:text-primary transition-colors line-clamp-2 leading-snug"
          >
            {book.title}
          </a>
        ) : (
          <p className="text-sm font-medium text-foreground line-clamp-2 leading-snug">{book.title}</p>
        )}
        <p className="text-[11px] text-muted-foreground">{book.author}</p>

        {book.status === "reading" && book.progress !== undefined && (
          <ProgressBar progress={book.progress} />
        )}

        {book.status === "finished" && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            {finishedAtDisplay ? `${labels.finishedAt} ${finishedAtDisplay}` : labels.finished}
          </p>
        )}

        {book.status === "on-hold" && (
          <>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {book.stoppedAt
                ? `${labels.stoppedAt}: ${book.stoppedAt}`
                : labels.stoppedAt}
            </p>
            {book.progress !== undefined && <ProgressBar progress={book.progress} />}
          </>
        )}
      </div>
    </div>
  );
}
