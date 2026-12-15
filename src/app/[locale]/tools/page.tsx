import { getTranslations } from "next-intl/server";
import { MainLayout } from "@/components/layout/main-layout";
import { MarketDashboard } from "@/components/tools/market-dashboard";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";


// Route statis penuh: HTML prerender + hash CSP (proxy.ts) agar cacheable.
export const dynamic = "force-static";
type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return pageMetadata(locale, "/tools", t("tools"), locale === "id" ? "Dashboard pasar langsung: crypto, saham AS & Indonesia, ETF, forex, dan komoditas." : "Live market dashboard: crypto, US & Indonesia stocks, ETFs, forex, and commodities.");
}

export default async function ToolsPage({ params }: Props) {
  const { locale } = await params;
  const tNav   = await getTranslations({ locale, namespace: "nav" });
  const tTools = await getTranslations({ locale, namespace: "tools" });

  return (
    <MainLayout>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{tNav("tools")}</h1>
          <p className="text-sm text-muted-foreground">{tTools("description")}</p>
        </div>
        <MarketDashboard locale={locale} />
      </div>
    </MainLayout>
  );
}
