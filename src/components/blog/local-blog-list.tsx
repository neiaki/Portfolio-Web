"use client";

import { fetchJson } from "@/lib/fetch-json";
import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { useTranslations } from "@/lib/i18n-client";
import { Calendar, Clock } from "lucide-react";
import { TagChip } from "@/components/blog/tag-chip";
import { Skeleton } from "@/components/ui/skeleton";
import type { PostMeta } from "@/lib/blog";

function PostSkeleton() {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border/40 bg-card p-5">
      <div className="flex justify-between">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-4 w-20" />
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
      <div className="flex gap-1.5 pt-1">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
    </div>
  );
}

interface LocalBlogListProps {
  locale: string;
  /** Post hasil render server (SSR) — tampil sebelum fetch client selesai. */
  initialPosts?: PostMeta[];
}

export function LocalBlogList({ locale, initialPosts }: LocalBlogListProps) {
  const t = useTranslations("blog");
  const tCommon = useTranslations("common");
  const [posts, setPosts] = useState<PostMeta[]>(initialPosts ?? []);
  const [loading, setLoading] = useState(!initialPosts?.length);
  // Cermin posts untuk handler catch: kegagalan refetch tidak boleh
  // menyembunyikan data SSR yang sudah tampil.
  const postsRef = useRef<PostMeta[]>(initialPosts ?? []);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Post SSR dipercaya pada mount pertama: jangan ganti dengan
    // skeleton lalu fetch ulang dataset yang sama. Fetch hanya untuk
    // retry (attempt > 0) atau saat locale berubah.
    if (attempt === 0 && initialPosts?.length) {
      setLoading(false);
      return;
    }
    // Reset di awal effect (konsisten blog-list): percobaan baru selalu
    // mulai dari skeleton, bukan dari status gagal percobaan lalu.
    setFailed(false);
    setLoading(true);
    const controller = new AbortController();
    fetchJson<PostMeta[]>(`/api/posts?locale=${locale}`, { signal: controller.signal })
      .then((d) => {
        const next = Array.isArray(d) ? d : [];
        postsRef.current = next;
        setPosts(next);
      })
      .catch((e) => {
        if ((e as Error)?.name !== "AbortError" && postsRef.current.length === 0) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt, locale, initialPosts]);

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        {Array.from({ length: 3 }).map((_, i) => <PostSkeleton key={i} />)}
      </div>
    );
  }

  if (failed) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="text-sm text-muted-foreground">{tCommon("errorDesc")}</p>
        <button
          type="button"
          onClick={() => { setFailed(false); setLoading(true); setAttempt((a) => a + 1); }}
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {tCommon("retry")}
        </button>
      </div>
    );
  }

  if (posts.length === 0) {
    return <p className="py-16 text-center text-sm text-muted-foreground">{t("noPosts")}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {posts.map((post) => (
        <Link
          key={post.slug}
          href={`/blog/${post.slug}`}
          className="group flex flex-col gap-2 rounded-xl border border-border/40 bg-card p-5 transition-all duration-200 hover:border-primary/30 hover:shadow-md hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <h2 className="font-semibold text-foreground group-hover:text-primary transition-colors leading-snug">
              {post.title}
            </h2>
            <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0">
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {post.readTime} {t("minRead")}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {new Date(post.date).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </div>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">
            {post.description}
          </p>

          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {post.tags.map((tag) => (
                <TagChip key={tag} tag={tag} className="text-[11px] py-0 px-2" />
              ))}
            </div>
          )}
        </Link>
      ))}
    </div>
  );
}
