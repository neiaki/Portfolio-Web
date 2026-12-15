"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ErrorBoundary } from "@/components/ui/error-boundary";

function TitleBar() {
  return <div className="h-7 w-52 rounded-lg bg-muted" />;
}

// Skeleton mengikuti struktur & tinggi konten FINAL widget masing-masing
// (grid statistik, panel, kalender MonkeyType) — skeleton generik beberapa
// baris membuat layout melompat ratusan px saat data tiba (CLS).
function CodingSkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      <TitleBar />
      <div className="rounded-xl border border-border bg-card p-3 sm:p-5 flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 rounded-lg border border-border bg-muted" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="h-36 sm:h-40 rounded-lg border border-border bg-muted" />
          <div className="h-36 sm:h-40 rounded-lg border border-border bg-muted" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[71px] sm:h-[74px] rounded-lg border border-border bg-muted" />
          ))}
        </div>
        <div className="h-[117px] sm:h-[176px] rounded-lg border border-border bg-muted" />
      </div>
    </div>
  );
}

function DuolingoSkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      <TitleBar />
      <div className="rounded-xl border border-border bg-card p-5 flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg border border-border bg-muted" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          <div className="h-[42px] rounded-lg border border-border bg-muted" />
          <div className="hidden h-[42px] rounded-lg border border-border bg-muted sm:block" />
          <div className="hidden h-[42px] rounded-lg border border-border bg-muted sm:block" />
        </div>
      </div>
    </div>
  );
}

function MonkeySkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      <TitleBar />
      <div className="rounded-xl border border-border bg-card p-3 sm:p-5 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg border border-border bg-muted" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="h-[194px] rounded-lg border border-border bg-muted" />
          <div className="h-[194px] rounded-lg border border-border bg-muted" />
        </div>
      </div>
    </div>
  );
}

function SkillsSkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Blok judul mobile wrap ±96px di final; desktop sebaris h-6. */}
        <div className="h-24 w-52 rounded-lg bg-muted sm:h-6" />
        <div className="h-9 w-28 rounded-full bg-muted" />
      </div>
      <div className="flex flex-col gap-2">
        <div className="h-[30px] rounded-full bg-muted" />
        <div className="h-[30px] rounded-full bg-muted" />
        <div className="h-[30px] rounded-full bg-muted" />
      </div>
    </div>
  );
}

// Gate mount berbasis viewport: chunk widget di bawah fold tidak
// diunduh/dihidrasi sampai mendekati viewport (rootMargin 200px
// memuat lebih dulu agar transisi tak terlihat). Skeleton fallback
// menjaga CLS sama seperti loading skeleton milik dynamic() sendiri.
// Urutan mount idle: widget yang jatuh tempo idle bersamaan dihidrasi
// bergantian lintas frame (jeda 150ms) agar longtask gabungan tidak
// menyendat saat user sedang scroll. Mount via IO tetap instan.
let idleMountOrder = 0;

function LazyOnView({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    // Screen-reader/kursus keyboard tidak selalu meng-scroll viewport:
    // pasang konten saat idle (maks 3 dtk) agar tetap masuk pohon
    // aksesibilitas tanpa longtask saat halaman sibuk.
    let idleId: number | undefined;
    let timer: number | undefined;
    const mountViaIdle = () => {
      const order = idleMountOrder++;
      timer = window.setTimeout(() => setShow(true), order * 150);
    };
    const ric = window.requestIdleCallback?.bind(window);
    if (ric) {
      idleId = ric(mountViaIdle, { timeout: 3000 });
    } else {
      timer = window.setTimeout(mountViaIdle, 3000);
    }
    return () => {
      io.disconnect();
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  return <div ref={ref}>{show ? children : fallback}</div>;
}

const SkillsSection = dynamic(
  () => import("@/components/home/skills-section").then((m) => m.SkillsSection),
  {
    ssr: false,
    loading: () => <SkillsSkeleton />,
  }
);

const CodingProgress = dynamic(
  () => import("@/components/widgets/coding-progress").then((m) => m.CodingProgress),
  { ssr: false, loading: () => <CodingSkeleton /> }
);

const DuolingoProgress = dynamic(
  () => import("@/components/widgets/duolingo-progress").then((m) => m.DuolingoProgress),
  { ssr: false, loading: () => <DuolingoSkeleton /> }
);

const MonkeyTypeWidget = dynamic(
  () => import("@/components/widgets/monkeytype-widget").then((m) => m.MonkeyTypeWidget),
  { ssr: false, loading: () => <MonkeySkeleton /> }
);

export function LazySkillsSection() {
  return (
    <ErrorBoundary>
      <LazyOnView fallback={<SkillsSkeleton />}>
        <SkillsSection />
      </LazyOnView>
    </ErrorBoundary>
  );
}

export function LazyCodingProgress() {
  return (
    <ErrorBoundary>
      <LazyOnView fallback={<CodingSkeleton />}>
        <CodingProgress />
      </LazyOnView>
    </ErrorBoundary>
  );
}

export function LazyDuolingoProgress() {
  return (
    <ErrorBoundary>
      <LazyOnView fallback={<DuolingoSkeleton />}>
        <DuolingoProgress />
      </LazyOnView>
    </ErrorBoundary>
  );
}

// Skeleton generik section below-fold: judul + blok kartu. Tinggi
// mendekati konten final (transient saat chunk dimuat / sebelum terlihat).
function SectionSkeleton({ className = "h-72" }: { className?: string }) {
  return (
    <div className="flex flex-col gap-4 animate-pulse" aria-hidden>
      <TitleBar />
      <div className={`rounded-xl border border-border bg-card ${className}`} />
    </div>
  );
}

const BrilliantProgress = dynamic(
  () => import("@/components/widgets/brilliant-progress"),
  { ssr: false, loading: () => <SectionSkeleton className="h-56" /> },
);

export function BrilliantProgressSection() {
  return (
    <ErrorBoundary>
      <LazyOnView fallback={<SectionSkeleton className="h-56" />}>
        <BrilliantProgress />
      </LazyOnView>
    </ErrorBoundary>
  );
}

const ExperienceSection = dynamic(
  () => import("@/components/home/experience-section").then((m) => m.ExperienceSection),
  { ssr: false, loading: () => <SectionSkeleton className="h-96" /> },
);
const CoursesSection = dynamic(
  () => import("@/components/home/courses-section").then((m) => m.CoursesSection),
  { ssr: false, loading: () => <SectionSkeleton className="h-80" /> },
);
const EducationSection = dynamic(
  () => import("@/components/home/education-section").then((m) => m.EducationSection),
  { ssr: false, loading: () => <SectionSkeleton className="h-72" /> },
);
const ContactSection = dynamic(
  () => import("@/components/home/contact-section").then((m) => m.ContactSection),
  { ssr: false, loading: () => <SectionSkeleton className="h-80" /> },
);

export function LazyExperienceSection() {
  return (
    <ErrorBoundary>
      <LazyOnView fallback={<SectionSkeleton className="h-96" />}>
        <ExperienceSection />
      </LazyOnView>
    </ErrorBoundary>
  );
}

export function LazyCoursesSection() {
  return (
    <ErrorBoundary>
      <LazyOnView fallback={<SectionSkeleton className="h-80" />}>
        <CoursesSection />
      </LazyOnView>
    </ErrorBoundary>
  );
}

export function LazyEducationSection() {
  return (
    <ErrorBoundary>
      <LazyOnView fallback={<SectionSkeleton className="h-72" />}>
        <EducationSection />
      </LazyOnView>
    </ErrorBoundary>
  );
}

export function LazyContactSection() {
  return (
    <ErrorBoundary>
      <LazyOnView fallback={<SectionSkeleton className="h-80" />}>
        <ContactSection />
      </LazyOnView>
    </ErrorBoundary>
  );
}

export function LazyMonkeyTypeWidget() {
  return (
    <ErrorBoundary>
      <LazyOnView fallback={<MonkeySkeleton />}>
        <MonkeyTypeWidget />
      </LazyOnView>
    </ErrorBoundary>
  );
}
