"use client";

import { useEffect, useState } from "react";
import { fetchJson } from "@/lib/fetch-json";
import { BookOpenText } from "lucide-react";
import { useTranslations } from "@/lib/i18n-client";
import { Skeleton } from "@/components/ui/skeleton";

type Book = {
  title: string;
  author: string;
  cover: string | null;
  progress: number;
  url?: string;
};

export function NowReading() {
  const t = useTranslations("widgets");
  const [book, setBook] = useState<Book | null>(null);
  const [done, setDone] = useState(false);
  // Bila cover gagal dimuat (mis. diblokir CSP/network), tampilkan
  // placeholder ikon — jangan ikon gambar rusak + teks alt yang terpotong.
  const [coverError, setCoverError] = useState(false);

  useEffect(() => {
    fetchJson<Book | null>("/api/now-reading")
      .then((d) => { if (d?.title) setBook(d); })
      .catch(() => {})
      .finally(() => setDone(true));
  }, []);

  // Animasi tumbuh nyata: bar mulai 0% lalu transition ke progress final —
  // tanpa ini transition-[width] tidak pernah berjalan (mount langsung
  // dengan width final).
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    if (!book) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setGrown(true));
    });
    return () => { cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); };
  }, [book]);

  if (!book) {
    // Loading: skeleton setinggi kartu final agar sidebar tidak melompat
    // saat data tiba. Null hanya bila fetch selesai tanpa buku.
    if (done) return null;
    return (
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3" aria-hidden>
        <Skeleton className="h-4 w-28" />
        <div className="flex gap-3">
          <Skeleton className="h-16 w-11 shrink-0" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-1.5 w-full" />
          </div>
        </div>
      </div>
    );
  }

  const BOOK = book;

  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <BookOpenText className="h-4 w-4 text-primary" />
        {t("nowReadingTitle")}
      </div>

      <div className="flex gap-3">
        {BOOK.cover && !coverError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={BOOK.cover}
            alt={BOOK.title}
            loading="lazy"
            decoding="async"
            onError={() => setCoverError(true)}
            className="h-16 w-11 rounded object-cover border border-border shrink-0"
          />
        ) : (
          <div className="h-16 w-11 rounded border border-border bg-muted shrink-0 flex items-center justify-center">
            <BookOpenText className="h-5 w-5 text-muted-foreground" />
          </div>
        )}

        <div className="flex flex-1 flex-col gap-1 min-w-0">
          {BOOK.url ? (
            <a
              href={BOOK.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-foreground hover:text-primary transition-colors line-clamp-2 leading-snug"
            >
              {BOOK.title}
            </a>
          ) : (
            <p className="text-sm font-medium text-foreground line-clamp-2 leading-snug">{BOOK.title}</p>
          )}
          <p className="text-[11px] text-muted-foreground">{BOOK.author}</p>

          <div className="mt-1 flex items-center gap-2">
            <div className="flex-1 h-1 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-700"
                style={{ width: grown ? `${BOOK.progress}%` : "0%" }}
              />
            </div>
            <span className="text-[10px] text-muted-foreground shrink-0">{BOOK.progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
