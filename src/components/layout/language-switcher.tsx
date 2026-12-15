"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";

export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const router = useRouter();
  const pathname = usePathname();

  const toggle = () => {
    const next = locale === "en" ? "id" : "en";
    // URL eksplisit via router App Router: router next-intl membangun
    // /en/...?_rsc yang kena redirect 307 (prefix as-needed) di prod
    // lalu gagal soft-navigate (full-reload, scroll hilang).
    const base = pathname.replace(/^\/(en|id)(?=\/|$)/, "");
    router.replace(next === "en" ? base || "/" : `/id${base}`, {
      scroll: false,
    });
  };

  return (
    <button
      onClick={toggle}
      aria-label={`EN / ID — ${locale === "en" ? "English" : "Bahasa Indonesia"} (${t("switchLanguage")})`}
      className="flex h-8 items-center gap-1 px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      <span className={locale === "en" ? "text-foreground font-semibold" : ""}>EN</span>
      <span className="text-muted-foreground/40">/</span>
      <span className={locale === "id" ? "text-foreground font-semibold" : ""}>ID</span>
    </button>
  );
}
