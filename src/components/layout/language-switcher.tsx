"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

// Dua tautan locale (bukan tombol router.replace): router next-intl
// membangun URL RSC /en/... untuk locale default yang kena redirect
// 307 (prefix as-needed) di prod lalu gagal soft-navigate. Link
// next-intl dengan prop locale adalah jalur yang sama dengan link
// navigasi situs (terbukti bekerja dua arah) + scroll:false menjaga
// posisi scroll seperti switcher global sebelumnya.
export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const pathname = usePathname();

  const options = [
    { loc: "en" as const, label: "EN", name: "English" },
    { loc: "id" as const, label: "ID", name: "Bahasa Indonesia" },
  ];
  const currentName =
    options.find((o) => o.loc === locale)?.name ?? "English";

  return (
    <div
      role="group"
      aria-label={`EN / ID — ${currentName} (${t("switchLanguage")})`}
      className="flex h-8 items-center gap-1 px-2 text-xs font-medium"
    >
      {options.map((o, i) => (
        <span key={o.loc} className="flex items-center gap-1">
          {i > 0 && <span className="text-muted-foreground/40">/</span>}
          {o.loc === locale ? (
            <span
              aria-current="true"
              aria-label={o.name}
              className="font-semibold text-foreground"
            >
              {o.label}
            </span>
          ) : (
            <Link
              href={pathname}
              locale={o.loc}
              scroll={false}
              hrefLang={o.loc}
              aria-label={o.name}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {o.label}
            </Link>
          )}
        </span>
      ))}
    </div>
  );
}
