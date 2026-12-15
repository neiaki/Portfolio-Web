"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "@/lib/i18n-client";
import { RefreshCcw } from "lucide-react";
import type { RouterUsage } from "@/app/api/router-usage/route";
import { fetchJson } from "@/lib/fetch-json";
import { Skeleton } from "@/components/ui/skeleton";

function formatTokens(n: number, localeTag: string): string {
  const scaled = (v: number, digits: number) =>
    v.toLocaleString(localeTag, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  if (n >= 1e9) return `${scaled(n / 1e9, 2)}B`;
  if (n >= 1e6) return `${scaled(n / 1e6, 1)}M`;
  if (n >= 1e3) return `${scaled(n / 1e3, 1)}K`;
  return n.toLocaleString(localeTag);
}

export function RouterUsageWidget() {
  const t = useTranslations("widgets");
  const localeTag = useLocale() === "id" ? "id-ID" : "en-US";
  const [usage, setUsage] = useState<RouterUsage | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetchJson<RouterUsage>("/api/router-usage")
      .then(setUsage)
      .catch(() => setUsage(null))
      .finally(() => setDone(true));
  }, []);

  // Loading: skeleton setinggi kartu final (sidebar tidak melompat).
  // Null hanya bila fetch selesai dan memang tidak terkonfigurasi.
  if (!done) {
    return (
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3" aria-hidden>
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="ml-auto h-3 w-14" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[52px] w-full rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-3 w-2/3" />
      </div>
    );
  }
  if (!usage || !usage.configured) return null;

  const cost = usage.cost.toLocaleString(localeTag, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });

  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/openrouter.svg"
          alt="OpenRouter"
          loading="lazy"
          decoding="async"
          className="h-4 w-4"
        />
        {t("routerUsageTitle")}
        <span className="ml-auto flex items-center gap-1 text-[11px] font-normal text-muted-foreground">
          <RefreshCcw className="h-3 w-3" />
          {t("routerUsageDays", { days: usage.days })}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-0.5 rounded-lg bg-muted/60 px-2.5 py-2">
          <span className="text-base font-bold tabular-nums text-foreground">
            {formatTokens(usage.totalTokens, localeTag)}
          </span>
          <span className="text-[10px] text-muted-foreground">{t("routerUsageTokens")}</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg bg-muted/60 px-2.5 py-2">
          <span className="text-base font-bold tabular-nums text-foreground">{cost}</span>
          <span className="text-[10px] text-muted-foreground">{t("routerUsageCost")}</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg bg-muted/60 px-2.5 py-2">
          <span className="text-base font-bold tabular-nums text-foreground">
            {usage.requests.toLocaleString(localeTag)}
          </span>
          <span className="text-[10px] text-muted-foreground">{t("routerUsageRequests")}</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg bg-muted/60 px-2.5 py-2">
          <span className="text-base font-bold tabular-nums text-foreground">
            {formatTokens(usage.promptTokens, localeTag)}
          </span>
          <span className="text-[10px] text-muted-foreground">{t("routerUsagePrompt")}</span>
        </div>
      </div>

      {usage.updatedAt && (
        <p className="text-[10px] text-muted-foreground">
          {t("routerUsageUpdated")}{" "}
          {new Date(usage.updatedAt).toLocaleDateString(localeTag, {
            month: "short",
            day: "numeric",
          })}
        </p>
      )}
    </div>
  );
}
