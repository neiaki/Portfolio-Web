"use client";

import { usePathname } from "next/navigation";
import type { PostLocale } from "@/lib/blog";
import {
  saveScrollPosition,
  useRestoreScrollPosition,
} from "@/lib/scroll-position";

// Switcher bahasa khusus artikel: pindah versi bahasa post ini tanpa
// bergantung pada switcher global di sidebar. Tautan dokumen biasa
// dengan cookie NEXT_LOCALE disetel ke locale tujuan saat klik —
// soft navigation antar-locale tidak andal di prod (fetch RSC ke
// locale default berprefix kena redirect 307 lalu gagal), dan
// tanpa cookie yang diperbarui middleware mengembalikan request
// tanpa prefix ke locale sebelumnya. Locale yang terjemahannya
// belum terbit tampil disabled (bukan tautan ke konten fallback).

interface BlogLanguageSwitcherProps {
  slug: string;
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
  activeLocale,
  availableLocales,
  groupLabel,
  unavailableTitle,
  currentLabel,
}: BlogLanguageSwitcherProps) {
  const pathname = usePathname();
  // Pulihkan posisi scroll yang disimpan sebelum pindah bahasa.
  useRestoreScrollPosition(pathname);

  // Cookie locale harus mengikuti tujuan: tanpa ini, middleware
  // locale-detection mengembalikan request tanpa prefix ke locale
  // cookie sebelumnya (/id). auxclick/contextmenu ikut disetel agar
  // buka-di-tab-baru tidak mental kembali.
  const rememberLocale =
    (loc: PostLocale, target: string, saveScroll: boolean) => () => {
      document.cookie = `NEXT_LOCALE=${loc}; path=/; max-age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
      // Scroll hanya disimpan pada klik utama — auxclick/contextmenu
      // yang dibatalkan (Esc) tidak boleh meninggalkan entri basi.
      if (saveScroll) saveScrollPosition(target);
    };

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-card p-0.5"
    >
      {OPTIONS.map(({ locale, label, ariaLabel }) => {
        const target =
          locale === "en" ? `/blog/${slug}` : `/id/blog/${slug}`;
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
          <a
            key={locale}
            href={target}
            hrefLang={locale}
            aria-label={ariaLabel}
            className={className}
            onClick={rememberLocale(locale, target, true)}
            onAuxClick={rememberLocale(locale, target, false)}
            onContextMenu={rememberLocale(locale, target, false)}
          >
            {label}
          </a>
        );
      })}
    </div>
  );
}
