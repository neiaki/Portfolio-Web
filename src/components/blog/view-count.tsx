"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "@/lib/i18n-client";
import { Eye } from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";

export function ViewCount({ slug }: { slug: string }) {
  const t = useTranslations("blog");
  const localeTag = useLocale() === "id" ? "id-ID" : "en-US";
  const [views, setViews] = useState<number | null>(null);

  useEffect(() => {
    const key = `viewed:${slug}`;
    const alreadySeen = sessionStorage.getItem(key);

    // POST to increment on first view this session, GET otherwise.
    // Session ditandai SETELAH request berhasil — kegagalan jaringan
    // tidak boleh menghilangkan increment selamanya dalam sesi ini.
    const method = alreadySeen ? "GET" : "POST";
    const controller = new AbortController();

    fetchJson<{ views: number; configured: boolean }>(`/api/views/${slug}`, {
      method,
      signal: controller.signal,
    })
      .then((d) => {
        if (method === "POST") sessionStorage.setItem(key, "1");
        if (d.configured) setViews(d.views);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [slug]);

  if (views === null) return null;

  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <Eye className="h-3.5 w-3.5" />
      {t("views", { count: views.toLocaleString(localeTag) })}
    </span>
  );
}
