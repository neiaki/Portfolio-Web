import { Link } from "@/i18n/navigation";
import type { PostLocale } from "@/lib/blog";

// Switcher bahasa khusus artikel: pindah versi bahasa post ini tanpa
// bergantung pada switcher global di sidebar. Server component —
// tautan memakai Link next-intl dengan prop locale (jalur navigasi
// yang sama dengan link nav situs) + scroll:false agar posisi baca
// dipertahankan. Router next-intl (replace) dihindari: ia membangun
// URL RSC /en/... yang kena redirect 307 di prod lalu gagal
// soft-navigate. Locale yang terjemahannya belum terbit tampil
// disabled (bukan tautan ke konten fallback) supaya pembaca tahu
// versi itu belum ada.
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
          <Link
            key={locale}
            href={`/blog/${slug}`}
            locale={locale}
            hrefLang={locale}
            scroll={false}
            aria-label={ariaLabel}
            className={className}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}
