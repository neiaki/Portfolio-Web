"use client";

import { usePathname, useRouter } from "next/navigation";
import type { PostLocale } from "@/lib/blog";

// Switcher bahasa khusus artikel: pindah versi bahasa post ini tanpa
// bergantung pada switcher global di sidebar. Client component agar
// navigasinya memakai router.replace dengan scroll:false — Link
// biasa pada segmen locale selalu kembali ke atas halaman (beda
// dengan switcher global yang mempertahankan posisi scroll).
// Locale yang varian terjemahannya belum terbit tampil disabled
// (bukan tautan ke konten fallback) supaya pembaca tahu versi itu
// belum ada.
interface BlogLanguageSwitcherProps {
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
  activeLocale,
  availableLocales,
  groupLabel,
  unavailableTitle,
  currentLabel,
}: BlogLanguageSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-card p-0.5"
    >
      {OPTIONS.map(({ locale, label, ariaLabel }) => {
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
          <button
            key={locale}
            type="button"
            aria-label={ariaLabel}
            onClick={() => {
              // URL eksplisit tanpa prefix locale default: router
              // next-intl membangun /en/...?_rsc yang kena redirect
              // 307 di prod lalu gagal soft-navigate (scroll hilang).
              const base = pathname.replace(/^\/(en|id)(?=\/|$)/, "");
              router.replace(locale === "en" ? base : `/id${base}`, {
                scroll: false,
              });
            }}
            className={className}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
