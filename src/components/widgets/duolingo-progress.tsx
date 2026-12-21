"use client";

import { useLocale, useTranslations } from "@/lib/i18n-client";
import { fetchJson } from "@/lib/fetch-json";
import { useEffect, useState, useRef } from "react";
import { useCountUp } from "@/hooks/use-count-up";
import { Flame, Trophy, BookOpen } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface Course {
  title: string;
  xp: number;
  lang: string;
}

interface DuolingoData {
  streak: number;
  totalXp: number;
  courses: Course[];
}


function CourseRow({ course, animStarted }: { course: Course; animStarted: boolean }) {
  const localeTag = useLocale() === "id" ? "id-ID" : "en-US";
  const xp = useCountUp(course.xp, 1200, animStarted);
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-2.5 flex items-center justify-between gap-2 shadow-sm">
      <span className="text-sm font-medium text-foreground truncate">{course.title}</span>
      <span className="shrink-0 text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5 tabular-nums">
        {xp.toLocaleString(localeTag)} XP
      </span>
    </div>
  );
}

export function DuolingoProgress() {
  const t = useTranslations("widgets");
  const localeTag = useLocale() === "id" ? "id-ID" : "en-US";
  const [data, setData] = useState<DuolingoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [animStarted, setAnimStarted] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    fetchJson<DuolingoData>("/api/duolingo")
      .then((d) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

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
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const streak   = useCountUp(data?.streak   ?? 0, 1200, animStarted && !!data);
  const totalXp  = useCountUp(data?.totalXp  ?? 0, 1200, animStarted && !!data);
  const courseCount = useCountUp(data?.courses.length ?? 0, 1200, animStarted && !!data);

  return (
    <section ref={sectionRef} className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="https://cdn.simpleicons.org/duolingo/58cc02" className="h-5 w-5" alt="Duolingo" loading="lazy" decoding="async" />
        <h2 className="text-lg font-semibold text-foreground">{t("duolingoTitle")}</h2>
      </div>

      <div className="rounded-2xl border border-border/40 bg-card p-5 flex flex-col gap-4">
        {loading ? (
          <>
            {/* Statistik final selalu 3 kolom (termasuk mobile) — jangan pakai
                SkeletonStatGrid yang 2 kolom di mobile. */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full border border-border" />
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
              <Skeleton className="h-[42px] w-full border border-border" />
              <Skeleton className="hidden h-[42px] w-full border border-border sm:block" />
              <Skeleton className="hidden h-[42px] w-full border border-border sm:block" />
            </div>
          </>
        ) : data ? (
          <div className="flex flex-col gap-4 animate-in fade-in duration-200">
            {/* Stat cards */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-lg border border-border bg-background p-2.5 sm:p-3 flex flex-col gap-1 shadow-sm">
                <Flame className="h-5 w-5 text-muted-foreground" />
                <p className="text-xl sm:text-2xl font-bold text-foreground tabular-nums">{streak.toLocaleString(localeTag)}</p>
                <p className="text-[11px] text-muted-foreground">{t("dayStreak")}</p>
              </div>
              <div className="rounded-lg border border-border bg-background p-2.5 sm:p-3 flex flex-col gap-1 shadow-sm">
                <Trophy className="h-5 w-5 text-primary" />
                <p className="text-xl sm:text-2xl font-bold text-primary tabular-nums">{totalXp.toLocaleString(localeTag)}</p>
                <p className="text-[11px] text-muted-foreground">{t("totalXp")}</p>
              </div>
              <div className="rounded-lg border border-border bg-background p-2.5 sm:p-3 flex flex-col gap-1 shadow-sm">
                <BookOpen className="h-5 w-5 text-muted-foreground" />
                <p className="text-xl sm:text-2xl font-bold text-foreground tabular-nums">{courseCount}</p>
                <p className="text-[11px] text-muted-foreground">{t("activeCourses")}</p>
              </div>
            </div>

            {/* Per-course XP */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
              {data.courses.map((course) => (
                <CourseRow key={course.lang} course={course} animStarted={animStarted} />
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground animate-in fade-in duration-200">{t("duolingoUnavailable")}</p>
        )}
      </div>
    </section>
  );
}
