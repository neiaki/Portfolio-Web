"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PostLocale } from "@/lib/blog";
import { saveScrollPosition } from "@/lib/scroll-position";

// Switcher bahasa KONTEN artikel saja: UI (sidebar, nav, footer) tetap
// dalam locale URL saat ini. Varian konten lain dijangkau lewat segmen
// sufiks /{content} pada URL yang sama (mis. UI Inggris + konten ID di
// /blog/<slug>/id) — navigasi lunak scroll:false, tanpa cookie locale
// dan tanpa reload dokumen. Locale yang terjemahannya belum terbit
// tampil disabled (bukan tautan ke konten fallback).

interface BlogLanguageSwitcherProps {
  slug: string;
  /** Locale UI halaman (dari segmen [locale] URL). */
  uiLocale: PostLocale;
  /** Bahasa konten yang sedang ditampilkan. */
  activeLocale: PostLocale;
  /** Varian terbit yang tersedia untuk post ini. */
  availableLocales: PostLocale[];
  groupLabel: string;
  unavailableTitle: string;
  currentLabel: string;
}

const OPTIONS: { locale: PostLocale; label: string; ariaLabel: string }[] = [
  { locale: "en", label: "EN", ariaLabel: "English" },
  { locale: "id", label: "ID", ariaLabel: "Bahasa Indonesia" },
];

export function BlogLanguageSwitcher({
  slug,
  uiLocale,
  activeLocale,
  availableLocales,
  groupLabel,
  unavailableTitle,
  currentLabel,
}: BlogLanguageSwitcherProps) {
  const router = useRouter();
  const prefix = uiLocale === "id" ? "/id" : "";

  // Konten default mengikuti UI (tanpa sufiks); konten lain memakai
  // sufiks /{locale} di URL yang sama agar UI tidak ikut berganti.
  const targetFor = (loc: PostLocale) =>
    loc === uiLocale ? `${prefix}/blog/${slug}` : `${prefix}/blog/${slug}/${loc}`;

  // Klik kiri biasa: navigasi lunak; posisi scroll disimpan per-path
  // tujuan dan dipulihkan efek switcher global di halaman baru
  // (scroll:false pada push antar-route tidak selalu mempertahankannya).
  // Klik tengah/modifier dibiarkan default browser (tab baru).
  const pushSoft =
    (target: string) => (e: React.MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      saveScrollPosition(target);
      router.push(target, { scroll: false });
    };

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-card p-0.5"
    >
      {OPTIONS.map(({ locale, label, ariaLabel }) => {
        const target = targetFor(locale);
        const active = locale === activeLocale;
        const available = availableLocales.includes(locale);
        const className = `rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors ${
          active
            ? "bg-foreground text-background"
            : available
              ? "text-muted-foreground hover:text-foreground"
              : "cursor-not-allowed text-muted-foreground/40"
        }`;
        if (active) {
          return (
            <span key={locale} aria-current="true" aria-label={ariaLabel} className={className}>
              {label}
              <span className="sr-only"> ({currentLabel})</span>
            </span>
          );
        }
        if (!available) {
          return (
            <span
              key={locale}
              aria-disabled="true"
              aria-label={ariaLabel}
              title={unavailableTitle}
              className={className}
            >
              {label}
              <span className="sr-only"> — {unavailableTitle}</span>
            </span>
          );
        }
        return (
          <Link
            key={locale}
            href={target}
            hrefLang={locale}
            aria-label={ariaLabel}
            className={className}
            onClick={pushSoft(target)}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}
