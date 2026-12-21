"use client";

import { fetchJson } from "@/lib/fetch-json";
import {
  formatWakaDate,
  formatWakaDuration,
} from "@/lib/wakatime-format";
import { useEffect, useState, useCallback, useRef, cloneElement } from "react";
import { useCountUp } from "@/hooks/use-count-up";
import { useLocale, useTranslations } from "@/lib/i18n-client";
import { GitHubCalendar, type Activity } from "react-github-calendar";
import { useTheme } from "@/lib/theme";
import { Code2 } from "lucide-react";

type WakaStats = {
  start: string;
  end: string;
  // Field numerik/ISO (format per-locale di klien); string legacy
  // di atas dipertahankan sebagai fallback respons lama.
  start_date?: string;
  end_date?: string;
  daily_avg: string;
  daily_avg_seconds?: number;
  this_week: string;
  this_week_seconds?: number;
  best_day: { date: string; time: string; date_iso?: string; seconds?: number };
  all_time: string;
  all_time_seconds?: number;
  languages: { name: string; percent: number }[];
  categories: { name: string; percent: number }[];
};

type GHStats = { total: number; thisWeek: number; bestDay: number; avg: number };

const GH_THEME = {
  dark: ["#313244", "#1e3a1a", "#2d5a27", "#4a9040", "#a6e3a1"],
  light: ["#ccd0da", "#c6e8c4", "#8dc68f", "#3da644", "#1b5e20"],
};

function StatCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-3 shadow-sm">
      <p className="text-[11px] font-semibold text-foreground mb-1">{label}</p>
      <p className="text-sm text-muted-foreground leading-snug">{children}</p>
    </div>
  );
}


function ProgressRow({ name, percent, animStarted }: { name: string; percent: number; animStarted: boolean }) {
  // Bar mengikuti angka rAF apa adanya — TANPA transition-[width]:
  // transition 500ms yang di-re-target tiap frame membuat bar tertinggal
  // di belakang angka % dan masih mengejar setelah angka berhenti.
  const animated = useCountUp(percent, 1200, animStarted);
  return (
    <div className="flex items-center gap-2">
      <span className="w-28 text-xs text-foreground truncate shrink-0">{name}</span>
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-primary/70"
          style={{ width: `${animated}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground w-7 text-right shrink-0 tabular-nums">{animated}%</span>
    </div>
  );
}

export function CodingProgress() {
  const t = useTranslations("home");
  const localeTag = useLocale() === "id" ? "id-ID" : "en-US";
  const { mode } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [waka, setWaka] = useState<WakaStats | null>(null);
  const [wakaFailed, setWakaFailed] = useState(false);
  const [ghStats, setGhStats] = useState<GHStats | null>(null);
  // Bila kalender GH gagal total, placeholder berhenti berdenyut setelah
  // 15 dtk (state terminal jujur: blok kalender legenda-saja di bawahnya).
  const [ghTimedOut, setGhTimedOut] = useState(false);
  const [ghFading, setGhFading] = useState(false);
  const [animStarted, setAnimStarted] = useState(false);
  const captured = useRef(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (ghStats) return;
    const fadeTimer = setTimeout(() => setGhFading(true), 14_800);
    const timer = setTimeout(() => setGhTimedOut(true), 15_000);
    return () => { clearTimeout(fadeTimer); clearTimeout(timer); };
  }, [ghStats]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setAnimStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const ghTotal    = useCountUp(ghStats?.total    ?? 0, 1200, animStarted && !!ghStats);
  const ghThisWeek = useCountUp(ghStats?.thisWeek ?? 0, 1200, animStarted && !!ghStats);
  const ghBestDay  = useCountUp(ghStats?.bestDay  ?? 0, 1200, animStarted && !!ghStats);
  const ghAvg      = useCountUp(ghStats?.avg      ?? 0, 1200, animStarted && !!ghStats);

  useEffect(() => {
    fetchJson<WakaStats>("/api/wakatime")
      .then(setWaka)
      .catch(() => setWakaFailed(true));
  }, []);

  const captureGH = useCallback((data: Activity[]) => {
    if (!captured.current && data.length > 0) {
      captured.current = true;
      const total = data.reduce((s, d) => s + d.count, 0);
      const bestDay = Math.max(...data.map((d) => d.count));
      const nonZero = data.filter((d) => d.count > 0);
      const avg = nonZero.length > 0 ? Math.round(total / nonZero.length) : 0;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 7);
      const thisWeek = data
        .filter((d) => new Date(d.date) >= cutoff)
        .reduce((s, d) => s + d.count, 0);
      Promise.resolve().then(() => setGhStats({ total, thisWeek, bestDay, avg }));
    }
    return data;
  }, []);

  const colorScheme = mode === "dark" ? "dark" : "light";
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const legendColors = mode === "dark" ? GH_THEME.dark : GH_THEME.light;

  const padData = useCallback((data: Activity[]) => {
    if (data.length === 0) return data;
    const todayStr = new Date().toLocaleDateString("en-CA");
    const startDate = new Date();
    startDate.setFullYear(startDate.getFullYear() - 1);
    startDate.setDate(startDate.getDate() - startDate.getDay());
    const startStr = startDate.toLocaleDateString("en-CA");
    const firstApiDate = data[0].date;
    const startPad: Activity[] = [];
    const cur = new Date(startStr);
    while (cur.toLocaleDateString("en-CA") < firstApiDate) {
      startPad.push({ date: cur.toLocaleDateString("en-CA"), count: 0, level: 0 });
      cur.setDate(cur.getDate() + 1);
    }
    const filteredData = data.filter((d) => d.date >= startStr && d.date <= todayStr);
    return [...startPad, ...filteredData];
  }, []);

  // Activity dari react-activity-calendar (level: number) berbeda tipe
  // dari Activity react-github-calendar (level: 0|1|2|3|4) — cukup
  // bentuk struktural yang benar-benar dibaca di sini.
  const renderBlock = useCallback((block: React.ReactElement, activity: { date: string; count: number }) => {
    const label = activity.count === 0
      ? t("ghNoContributions", { date: activity.date })
      : t("ghContributionsOn", {
          count: activity.count,
          plural: `contribution${activity.count !== 1 ? "s" : ""}`,
          date: activity.date,
        });
    return cloneElement(block as React.ReactElement<React.HTMLAttributes<SVGRectElement>>, {
      onMouseEnter: () => setHoverLabel(label),
      onMouseLeave: () => setHoverLabel(null),
      style: { cursor: "default" },
    });
  }, [t]);

  return (
    <section ref={sectionRef} className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Code2 className="h-4 w-4 text-primary" />
        <h2 className="text-lg font-semibold text-foreground">{t("codingProgressTitle")}</h2>
      </div>

      <div className="rounded-2xl border border-border/40 bg-card p-5 flex flex-col gap-4">
        {wakaFailed && !waka ? (
          <p role="status" className="py-8 text-center text-sm text-muted-foreground animate-in fade-in duration-200">
            {t("wakaUnavailable")}
          </p>
        ) : waka ? (
          <div className="flex flex-col gap-4 animate-in fade-in duration-200">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <StatCard label={t("wakaStart")}>
                {waka.start_date
                  ? formatWakaDate(waka.start_date, localeTag)
                  : waka.start}
              </StatCard>
              <StatCard label={t("wakaEnd")}>
                {waka.end_date
                  ? formatWakaDate(waka.end_date, localeTag)
                  : waka.end}
              </StatCard>
              <StatCard label={t("wakaDailyAvg")}>
                {waka.daily_avg_seconds != null
                  ? formatWakaDuration(waka.daily_avg_seconds, localeTag)
                  : waka.daily_avg}
              </StatCard>
              <StatCard label={t("wakaThisWeek")}>
                {waka.this_week_seconds != null
                  ? formatWakaDuration(waka.this_week_seconds, localeTag)
                  : waka.this_week}
              </StatCard>
              <StatCard label={t("wakaBestDay")}>
                {waka.best_day.date_iso
                  ? formatWakaDate(waka.best_day.date_iso, localeTag)
                  : waka.best_day.date}{" "}
                (
                {waka.best_day.seconds != null
                  ? formatWakaDuration(waka.best_day.seconds, localeTag)
                  : waka.best_day.time}
                )
              </StatCard>
              <StatCard label={t("wakaAllTime")}>
                {waka.all_time_seconds != null
                  ? formatWakaDuration(waka.all_time_seconds, localeTag)
                  : waka.all_time}
              </StatCard>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-border/60 bg-background/50 p-3 flex flex-col gap-2">
                <p className="text-[11px] font-semibold text-foreground">{t("wakaLanguages")}</p>
                {waka.languages.map((l) => (
                  <ProgressRow key={l.name} name={l.name} percent={l.percent} animStarted={animStarted} />
                ))}
              </div>
              <div className="rounded-lg border border-border/60 bg-background/50 p-3 flex flex-col gap-2">
                <p className="text-[11px] font-semibold text-foreground">{t("wakaCategories")}</p>
                {waka.categories.map((c) => (
                  <ProgressRow key={c.name} name={c.name} percent={c.percent} animStarted={animStarted} />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 rounded-lg border border-border bg-muted animate-pulse" />
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="h-36 sm:h-40 rounded-lg border border-border bg-muted animate-pulse" />
              <div className="h-36 sm:h-40 rounded-lg border border-border bg-muted animate-pulse" />
            </div>
          </>
        )}

        {/* Placeholder GH sebagai sibling di luar ternary WakaTime: tetap
            tampil baik saat WakaTime tiba lebih dulu dari data GH (tanpa
            placeholder ini section turun sesaat sebesar grid GH), dan
            hilang bersamaan dengan tampilnya grid real di bawah. */}
        {!ghStats && !ghTimedOut && (
          <div className={`grid grid-cols-2 gap-2 sm:grid-cols-4 transition-opacity duration-200 ${ghFading ? "opacity-0" : "opacity-100"}`}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-[71px] sm:h-[74px] rounded-lg border border-border bg-muted animate-pulse" />
            ))}
          </div>
        )}

        {ghStats && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { labelKey: "ghTotal",    value: ghTotal.toLocaleString(localeTag), suffix: undefined },
              { labelKey: "ghThisWeek", value: ghThisWeek.toLocaleString(localeTag), suffix: undefined },
              { labelKey: "ghBestDay",  value: ghBestDay.toLocaleString(localeTag),        suffix: undefined },
              { labelKey: "ghAverage",  value: ghAvg.toLocaleString(localeTag),            suffix: t("ghPerDay") },
            ].map(({ labelKey, value, suffix }) => (
              <div key={labelKey} className="rounded-lg border border-border bg-background p-2.5 sm:p-3 shadow-sm">
                <p className="text-[11px] text-muted-foreground mb-1">{t(labelKey as Parameters<typeof t>[0])}</p>
                <p className="text-lg sm:text-xl font-bold text-foreground tabular-nums">
                  {value}
                  {suffix && (
                    <span className="text-[10px] text-muted-foreground font-normal ml-1">{suffix}</span>
                  )}
                </p>
              </div>
            ))}
          </div>
        )}

        {mounted ? (
          <div ref={calendarRef} className="flex flex-col gap-2">
            <div className="min-h-[85px] sm:min-h-36 overflow-x-auto [&>div]:w-full [&_svg]:w-full [&_svg]:h-auto">
              <GitHubCalendar
                username="NeiaKI"
                year="last"
                colorScheme={colorScheme}
                theme={GH_THEME}
                fontSize={10}
                blockSize={14}
                blockMargin={3}
                blockRadius={7}
                showColorLegend={false}
                showTotalCount={false}
                transformData={(data) => captureGH(padData(data))}
                renderBlock={renderBlock}
                style={{ width: "100%" }}
              />
            </div>
            <div className="flex h-6 items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                {/* Label skala tetap terbaca SR di mobile walau visual disembunyikan; di desktop label visual sm:inline sudah masuk accessibility tree, jadi span ini disembunyikan agar tidak terbaca ganda. */}
                <span className="sr-only sm:hidden">{t("ghLess")} – {t("ghMore")}</span>
                <span className="hidden sm:inline">{t("ghLess")}</span>
                {legendColors.map((color, i) => (
                  <svg key={i} width="11" height="11">
                    <rect width="11" height="11" rx="6" fill={color} />
                  </svg>
                ))}
                <span className="hidden sm:inline">{t("ghMore")}</span>
              </div>
              <span className={`rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                hoverLabel
                  ? "bg-foreground px-2 py-0.5 text-background"
                  : "text-muted-foreground"
              }`}>
                {hoverLabel ?? (ghStats ? t("ghContributionsYear", { count: ghStats.total.toLocaleString(localeTag) }) : "")}
              </span>
            </div>
          </div>
        ) : (
          // Tinggi placeholder mendekati kalender final (±85px mobile / ±141px desktop).
          <div className="h-[117px] sm:h-[176px] rounded-lg border border-border bg-muted animate-pulse" />
        )}
      </div>
    </section>
  );
}
