import { getTranslations } from "next-intl/server";
import { Sparkles, FileText } from "lucide-react";
import Link from "next/link";

export async function AboutSection({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "home" });

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-foreground">{t("aboutTitle")}</h2>

      <p className="text-sm text-muted-foreground leading-relaxed">
        {t("aboutDesc")}
      </p>

      <div className="flex flex-wrap gap-3 pt-1">
        {/* View CV — shimmer sweep. Link next/link polos seperti hero-section:
           Link @/i18n/navigation butuh provider client next-intl yang
           tidak dipasang repo ini (providernya I18nProvider custom). */}
        <Link
          href={locale === "id" ? "/id/cv" : "/cv"}
          className="relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-border bg-card px-5 py-2 text-sm font-medium text-foreground transition-transform hover:scale-[1.02]"
        >
          <span
            aria-hidden="true"
            className="animate-shiny-sweep pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/15 via-50% to-transparent"
          />
          <Sparkles className="relative h-4 w-4 text-yellow-300" />
          <span className="relative">{t("viewCV")}</span>
        </Link>

        {/* View Portfolio in PDF — animated gradient text */}
        <Link
          href={locale === "id" ? "/id/portfolio" : "/portfolio"}
          className="group relative inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-5 py-2 text-sm font-medium transition-transform hover:scale-[1.02] [--bg-size:300%] shadow-[inset_0_-8px_10px_#8fdfff1f] hover:shadow-[inset_0_-5px_10px_#8fdfff3f]"
        >
          <span className="animate-gradient bg-gradient-to-r from-amber-800 via-purple-700 to-amber-800 dark:from-[#ffaa40] dark:via-purple-400 dark:to-[#ffaa40] bg-[length:var(--bg-size)_100%] bg-clip-text text-transparent">
            {t("viewPortfolioPDF")}
          </span>
          <FileText className="h-3.5 w-3.5 text-white/70 transition-transform duration-300 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  );
}
