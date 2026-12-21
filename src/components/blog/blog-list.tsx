"use client";

import { useState, useEffect } from "react";
import { useLocale, useTranslations } from "@/lib/i18n-client";
import Image from "next/image";
import { ArrowUpRight, Clock, Calendar, Newspaper } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { TagBrandIcon } from "@/components/blog/tag-chip";
import { fetchJson } from "@/lib/fetch-json";

interface Article {
  id: number;
  title: string;
  description: string;
  url: string;
  published_at: string;
  reading_time?: number;
  cover_image: string | null;
  tags: string[];
}

function formatDate(date: string, locale = "en-US") {
  return new Date(date).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ArticleCard({ article }: { article: Article }) {
  const t = useTranslations("blog");
  const localeTag = useLocale() === "id" ? "id-ID" : "en-US";
  // Cover strip lebar (aspek >3, mis. thumbnail Medium) berpadding
  // putih internal: zoom ekstra memotong padding agar tak letterbox.
  const [strip, setStrip] = useState(false);

  // url kosong/"#" tidak pernah menjadi tautan mati: kartu dirender
  // sebagai div biasa tanpa perilaku tautan.
  const href = article.url && article.url !== "#" ? article.url : null;
  const cardClassName =
    "group flex flex-col rounded-2xl border border-border bg-card overflow-hidden transition-all hover:border-primary/30 hover:shadow-sm";
  const content = (
    <>
      {/* Thumbnail */}
      <div className="relative h-48 w-full overflow-hidden bg-muted/40 shrink-0">
        {article.cover_image ? (
          <Image
            src={article.cover_image}
            alt={article.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 470px"
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth / img.naturalHeight > 3) setStrip(true);
            }}
            className={`object-cover object-center transition-transform duration-300 ${
              strip
                ? "scale-[3.2] group-hover:scale-[3.35]"
                : "scale-[1.15] group-hover:scale-[1.22]"
            }`}
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <svg className="h-14 w-14 text-muted-foreground/20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        {/* Tags */}
        {article.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {article.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
              >
                <TagBrandIcon tag={tag} className="h-2.5 w-2.5" />
                #{tag}
              </span>
            ))}
          </div>
        )}

        <h2 className="font-semibold text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
          {article.title}
        </h2>

        <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed flex-1">
          {article.description}
        </p>

        {/* Footer */}
        <div className="flex items-center justify-between pt-1 border-t border-border/50">
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {formatDate(article.published_at, localeTag)}
            </span>
            {article.reading_time && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {article.reading_time} {t("minRead")}
              </span>
            )}
          </div>
          <span className="flex items-center gap-1 text-xs text-muted-foreground group-hover:text-primary transition-colors">
            {t("readMore")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cardClassName}>
      {content}
    </a>
  ) : (
    <div className={cardClassName}>{content}</div>
  );
}

function ArticleSkeleton() {
  return (
    <div className="flex flex-col rounded-2xl border border-border bg-card overflow-hidden">
      <Skeleton className="h-48 w-full rounded-none" />
      <div className="flex flex-col gap-2.5 p-4">
        <div className="flex gap-1">
          <Skeleton className="h-4 w-12 rounded-full" />
          <Skeleton className="h-4 w-16 rounded-full" />
        </div>
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
        <div className="flex justify-between pt-1">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
    </div>
  );
}

export function BlogList({ source }: { source: "devto" | "medium" }) {
  const t = useTranslations("blog");
  const tCommon = useTranslations("common");
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    setArticles([]);
    fetchJson<Article[]>(source === "devto" ? "/api/devto" : "/api/medium", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((d) => setArticles(Array.isArray(d) ? d : []))
      .catch((e) => {
        if ((e as Error)?.name !== "AbortError") setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [source, attempt]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => <ArticleSkeleton key={i} />)}
      </div>
    );
  }

  if (failed) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="text-sm text-muted-foreground">{tCommon("errorDesc")}</p>
        <button
          type="button"
          onClick={() => setAttempt((a) => a + 1)}
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {tCommon("retry")}
        </button>
      </div>
    );
  }

  if (articles.length === 0) {
    if (source === "devto") {
      return (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Newspaper className="h-10 w-10 text-muted-foreground/40" aria-hidden />
          <p className="text-sm font-medium text-foreground">{t("noPosts")}</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {t("devtoEmptyDesc")}
          </p>
          <a
            href="https://dev.to"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            {t("devtoEmptyCta")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      );
    }
    return (
      <p className="py-16 text-center text-sm text-muted-foreground">{t("noPosts")}</p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {articles.map((article) => (
        <ArticleCard key={article.id} article={article} />
      ))}
    </div>
  );
}
