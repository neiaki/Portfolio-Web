import { getTranslations } from "next-intl/server";
import { BookCheck, BookOpen, BookOpenText, Hourglass } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { MainLayout } from "@/components/layout/main-layout";
import { BookCard, type BookCardLabels } from "@/components/books/book-card";
import { localeTagFor } from "@/components/document/document-sections";
import { coverUrlFor, getCatalogBooks, groupBooksByStatus, wikipediaUrl } from "@/lib/books";
import { pageMetadata } from "@/lib/seo";
import type { BookStatus, CatalogBook } from "@/data/books";

type Props = { params: Promise<{ locale: string }> };

// Tanggal selesai pada kartu memakai nama bulan panjang agar terbaca utuh
// ("September 2021" di kedua locale); helper bersama formatMonthYear
// memakai bulan pendek untuk CV dan sengaja tidak diubah di sini.
function formatFinishedMonthYear(value: string, locale: string): string {
  return new Date(`${value}-01`).toLocaleDateString(localeTagFor(locale), {
    month: "long",
    year: "numeric",
  });
}

type BookSection = {
  status: BookStatus;
  icon: LucideIcon;
  title: string;
  emptyMessage: string;
  books: CatalogBook[];
};

// Data hanya dari file lokal (content/now-reading.json + arsip statis)
// yang ikut ter-build — render per-request tidak perlu. Perubahan data
// selalu lewat commit + redeploy, jadi force-static aman di sini.
export const dynamic = "force-static";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "books" });
  return pageMetadata(locale, "/books", t("title"), t("description"));
}

export default async function BooksPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "books" });
  // Judul seksi reading memakai ulang label widget yang sudah ada.
  const tw = await getTranslations({ locale, namespace: "widgets" });

  const books = getCatalogBooks();
  const grouped = groupBooksByStatus(books);

  const sections: BookSection[] = [
    {
      status: "reading",
      icon: BookOpenText,
      title: tw("nowReadingTitle"),
      emptyMessage: t("emptyReading"),
      books: grouped.reading,
    },
    {
      status: "on-hold",
      icon: Hourglass,
      title: t("onHold"),
      emptyMessage: t("emptyOnHold"),
      books: grouped["on-hold"],
    },
    {
      status: "finished",
      icon: BookCheck,
      title: t("finished"),
      emptyMessage: t("emptyFinished"),
      books: grouped.finished,
    },
  ];

  const cardLabels: BookCardLabels = {
    finished: t("finished"),
    finishedAt: t("finishedAt"),
    stoppedAt: t("stoppedAt"),
    wikipediaCover: t("wikipediaCover"),
  };

  return (
    <MainLayout>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-border bg-card">
            <BookOpen className="h-8 w-8 text-primary" aria-hidden />
          </div>
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("summary", {
              count: books.length,
              reading: grouped.reading.length,
              finished: grouped.finished.length,
              onHold: grouped["on-hold"].length,
            })}
          </p>
        </div>

        {sections.map(({ status, icon: Icon, title, emptyMessage, books: sectionBooks }) => (
          <section key={status} className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <Icon className="h-5 w-5 text-primary" />
              {title}
            </h2>
            {sectionBooks.length === 0 ? (
              <div className="rounded-xl border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
                {emptyMessage}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {sectionBooks.map((book) => (
                  <BookCard
                    key={`${book.status}-${book.title}`}
                    book={book}
                    coverUrl={coverUrlFor(book.isbn)}
                    wikipediaUrl={wikipediaUrl(book, locale)}
                    finishedAtDisplay={
                      book.finishedAt
                        ? formatFinishedMonthYear(book.finishedAt, locale)
                        : undefined
                    }
                    labels={cardLabels}
                  />
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </MainLayout>
  );
}
