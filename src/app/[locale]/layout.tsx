import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { safeJsonLd } from "@/lib/utils";
import { alternates, canonicalUrl, SITE_URL } from "@/lib/seo";
import { ShortcutModal } from "@/components/ui/shortcut-modal";
import type { Metadata } from "next";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

function extractNonce(headerStore: Headers) {
  return (
    headerStore.get("x-nonce") ??
    headerStore.get("Content-Security-Policy")?.match(/'nonce-([^']+)'/)?.[1]
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  const baseUrl = SITE_URL;

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: "Febiyanto Rizki Qurbandi — Software Engineer",
      template: "%s | Febiyanto Rizki Qurbandi",
    },
    description: t("heroDesc"),
    keywords: ["Febiyanto Rizki Qurbandi", "nateeki", "Software Engineer", "Next.js", "React", "TypeScript", "Go", "Tangerang", "Indonesia"],
    authors: [{ name: "Febiyanto Rizki Qurbandi", url: baseUrl }],
    creator: "Febiyanto Rizki Qurbandi",
    openGraph: {
      type: "website",
      locale: locale === "id" ? "id_ID" : "en_US",
      alternateLocale: locale === "id" ? "en_US" : "id_ID",
      url: canonicalUrl(locale, "/"),
      siteName: "Febiyanto Rizki Qurbandi",
      title: "Febiyanto Rizki Qurbandi — Software Engineer",
      description: t("heroDesc"),
      images: [{ url: `/api/og?title=Febiyanto+Rizki+Qurbandi&desc=Software+Engineer+%C2%B7+Linux+Enthusiast`, width: 1200, height: 630, alt: "Febiyanto Rizki Qurbandi Portfolio" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Febiyanto Rizki Qurbandi — Software Engineer",
      description: t("heroDesc"),
      creator: "@nateeki",
      images: [`/api/og?title=Febiyanto+Rizki+Qurbandi&desc=Software+Engineer+%C2%B7+Linux+Enthusiast`],
    },
    alternates: alternates(locale, "/"),
    // robots TIDAK dideklarasikan di sini (default index,follow): deklarasi
    // layout + not-found menghasilkan DUA tag meta robots pada halaman 404.
    other: {
      "application-name": "nateeki",
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as "en" | "id")) {
    notFound();
  }

  const messages = await getMessages();
  const nonce = extractNonce(await headers());
  const baseUrl = SITE_URL;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${baseUrl}/#person`,
        name: "Febiyanto Rizki Qurbandi",
        alternateName: "EKI",
        url: baseUrl,
        sameAs: [
          "https://github.com/NeiaKI",
          "https://linkedin.com/in/febiyanto-rizki",
          "https://instagram.com/nateeki",
          "https://x.com/nateeki",
        ],
        jobTitle: "Software Engineer",
        worksFor: { "@type": "Organization", name: "PT. Teknologi Nusantara Digital" },
        address: { "@type": "PostalAddress", addressLocality: "Tangerang Selatan", addressCountry: "ID" },
      },
      {
        "@type": "WebSite",
        "@id": `${baseUrl}/#website`,
        url: baseUrl,
        name: "Febiyanto Rizki Qurbandi — Portfolio",
        author: { "@id": `${baseUrl}/#person` },
        inLanguage: ["en", "id"],
      },
    ],
  };

  return (
    <NextIntlClientProvider messages={messages}>
      <script
        nonce={nonce}
        suppressHydrationWarning
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      {children}
      <ShortcutModal />
    </NextIntlClientProvider>
  );
}
