"use client";

import { useLocale, useTranslations } from "@/lib/i18n-client";
import { fetchJson } from "@/lib/fetch-json";
import { useEffect, useRef, useState } from "react";
import { useCountUp } from "@/hooks/use-count-up";
import { BookOpenCheck, Flame, Sparkles } from "lucide-react";
import { Skeleton, SkeletonStatGrid } from "@/components/ui/skeleton";

interface BrilliantCourse {
  title: string;
  progress: number;
}

interface BrilliantData {
  streak: number;
  totalXp: number;
  lessonsCompleted: number;
  courses: BrilliantCourse[];
}


function CourseProgress({ course }: { course: BrilliantCourse }) {
  const t = useTranslations("widgets");
  // Animasi tumbuh nyata dari 0% — tanpa state ini transition-[width]
  // tidak pernah berjalan karena mount langsung dengan width final.
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setGrown(true));
    });
    return () => { cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); };
  }, []);

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-background px-3 py-2.5 shadow-sm">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="truncate font-medium text-foreground">{course.title}</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">{course.progress}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={`${course.title} ${t("progress")}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={course.progress}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-700"
          style={{ width: grown ? `${course.progress}%` : "0%" }}
        />
      </div>
    </div>
  );
}

export default function BrilliantProgress() {
  const t = useTranslations("widgets");
  const localeTag = useLocale() === "id" ? "id-ID" : "en-US";
  const [data, setData] = useState<BrilliantData | null>(null);
  const [loading, setLoading] = useState(true);
  const [animStarted, setAnimStarted] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchJson<BrilliantData>("/api/brilliant", { signal: controller.signal })
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const element = sectionRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setAnimStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const streak = useCountUp(data?.streak ?? 0, 1200, animStarted && !!data);
  const totalXp = useCountUp(data?.totalXp ?? 0, 1200, animStarted && !!data);
  const lessons = useCountUp(data?.lessonsCompleted ?? 0, 1200, animStarted && !!data);

  return (
    <section ref={sectionRef} className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="flex h-5 w-5 items-center justify-center rounded bg-primary/15 text-primary">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <h2 className="text-lg font-semibold text-foreground">{t("brilliantTitle")}</h2>
      </div>

      <div className="flex flex-col gap-4 rounded-2xl border border-border/40 bg-card p-5">
        {loading ? (
          <>
            <SkeletonStatGrid cols={3} count={3} />
            {/* 4 skeleton kursus (≈2 baris desktop) agar tinggi container
                mendekati konten final — 2 skeleton membuat container
                menyusut/membesar jauh saat data tiba. */}
            <div className="grid gap-2 sm:grid-cols-2">
              <Skeleton className="h-14 w-full border border-border" />
              <Skeleton className="h-14 w-full border border-border" />
              <Skeleton className="h-14 w-full border border-border" />
              <Skeleton className="h-14 w-full border border-border" />
            </div>
          </>
        ) : data ? (
          <div className="flex flex-col gap-4 animate-in fade-in duration-200">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="flex flex-col gap-1 rounded-lg border border-border bg-background p-2.5 shadow-sm sm:p-3">
                <Flame className="h-5 w-5 text-muted-foreground" />
                <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">{streak.toLocaleString(localeTag)}</p>
                <p className="text-[11px] text-muted-foreground">{t("dayStreak")}</p>
              </div>
              <div className="flex flex-col gap-1 rounded-lg border border-border bg-background p-2.5 shadow-sm sm:p-3">
                <Sparkles className="h-5 w-5 text-primary" />
                <p className="text-xl font-bold tabular-nums text-primary sm:text-2xl">{totalXp.toLocaleString(localeTag)}</p>
                <p className="text-[11px] text-muted-foreground">{t("totalXp")}</p>
              </div>
              <div className="flex flex-col gap-1 rounded-lg border border-border bg-background p-2.5 shadow-sm sm:p-3">
                <BookOpenCheck className="h-5 w-5 text-muted-foreground" />
                <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">{lessons.toLocaleString(localeTag)}</p>
                <p className="text-[11px] text-muted-foreground">{t("lessonsDone")}</p>
              </div>
            </div>

            {data.courses.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {data.courses.map((course) => (
                  <CourseProgress key={course.title} course={course} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground animate-in fade-in duration-200">{t("brilliantUnavailable")}</p>
        )}
      </div>
    </section>
  );
}
