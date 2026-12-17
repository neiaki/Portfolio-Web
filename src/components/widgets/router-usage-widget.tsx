"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "@/lib/i18n-client";
import { useCountUp } from "@/hooks/use-count-up";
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

// Cache sesi modul: MainLayout dirender per halaman sehingga widget ini
// remount tiap navigasi situs (terukur di browser: node kartu berganti
// dan data terambil lagi). Cache ini mengingat data terakhir sesi ini
// agar remount langsung menampilkan nilai akhir di tempat, tanpa
// animasi ulang dari nol dan tanpa skeleton.
let cachedUsage: RouterUsage | null = null;

export function RouterUsageWidget() {
  const t = useTranslations("widgets");
  const localeTag = useLocale() === "id" ? "id-ID" : "en-US";
  const [usage, setUsage] = useState<RouterUsage | null>(() => cachedUsage);
  const [done, setDone] = useState(() => cachedUsage !== null);
  // Bila cache sesi ada, pemuatan ini bukan yang pertama: tampilkan
  // nilai akhir langsung (animasi hanya pada pemuatan pertama situs).
  // Ref menangkap status saat mount pertama instance ini saja.
  const holdFinal = useRef(cachedUsage !== null).current;

  useEffect(() => {
    fetchJson<RouterUsage>("/api/router-usage")
      .then((u) => {
        if (u?.configured) cachedUsage = u;
        setUsage(u);
      })
      .catch(() => {})
      .finally(() => setDone(true));
  }, []);

  // Hook animasi wajib sebelum early return mana pun. animateOnce membuat
  // animasi hanya berjalan pada pemuatan pertama; navigasi atau perubahan
  // data sesudahnya langsung menampilkan nilai akhir tanpa replay.
  const animActive = done && !!usage?.configured && !holdFinal;
  const promptShareTarget =
    usage && usage.totalTokens > 0
      ? (usage.promptTokens / usage.totalTokens) * 100
      : 0;
  const animTotal = useCountUp(usage?.totalTokens ?? 0, 1200, animActive, 0, undefined, true);
  const animCost = useCountUp(usage?.cost ?? 0, 1200, animActive, 2, undefined, true);
  const animRequests = useCountUp(usage?.requests ?? 0, 1200, animActive, 0, undefined, true);
  const animPrompt = useCountUp(usage?.promptTokens ?? 0, 1200, animActive, 0, undefined, true);
  const animShare = useCountUp(promptShareTarget, 1200, animActive, 0, undefined, true);
  // Remount dari cache sesi: nilai akhir langsung, tanpa animasi.
  const shownTotal = holdFinal ? (usage?.totalTokens ?? 0) : animTotal;
  const shownCost = holdFinal ? (usage?.cost ?? 0) : animCost;
  const shownRequests = holdFinal ? (usage?.requests ?? 0) : animRequests;
  const shownPrompt = holdFinal ? (usage?.promptTokens ?? 0) : animPrompt;
  const shownShareRaw = holdFinal ? promptShareTarget : animShare;
  const shareShown = Math.round(Math.min(100, Math.max(0, shownShareRaw)));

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

  const cost = shownCost.toLocaleString(localeTag, {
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
            {formatTokens(shownTotal, localeTag)}
          </span>
          <span className="text-[10px] text-muted-foreground">{t("routerUsageTokens")}</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg bg-muted/60 px-2.5 py-2">
          <span className="text-base font-bold tabular-nums text-foreground">{cost}</span>
          <span className="text-[10px] text-muted-foreground">{t("routerUsageCost")}</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg bg-muted/60 px-2.5 py-2">
          <span className="text-base font-bold tabular-nums text-foreground">
            {shownRequests.toLocaleString(localeTag)}
          </span>
          <span className="text-[10px] text-muted-foreground">{t("routerUsageRequests")}</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg bg-muted/60 px-2.5 py-2">
          <span className="text-base font-bold tabular-nums text-foreground">
            {formatTokens(shownPrompt, localeTag)}
          </span>
          <span className="text-[10px] text-muted-foreground">{t("routerUsagePrompt")}</span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <div
          className="h-1 rounded-full bg-muted overflow-hidden"
          role="progressbar"
          aria-label={t("routerUsagePromptShare", { percent: shareShown })}
          aria-valuenow={shareShown}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${Math.min(100, Math.max(0, shownShareRaw))}%` }}
          />
        </div>
        <p className="text-[10px] text-muted-foreground">
          {t("routerUsagePromptShare", { percent: shareShown })}
        </p>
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
