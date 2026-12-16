import { I18nProvider } from "@/lib/i18n-client";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Geist, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import { routing } from "@/i18n/routing";
import { safeJsonLd } from "@/lib/utils";
import { alternates, canonicalUrl, SITE_URL } from "@/lib/seo";
import { ShortcutModalLazy } from "@/components/ui/shortcut-modal-lazy";
import { Providers } from "@/components/providers";
import { LoadingScreen } from "@/components/ui/loading-screen";
import type { Metadata } from "next";
import "@/app/globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
  // Mono hanya untuk logo/terminal/kode kecil — jangan preload di semua halaman.
  preload: false,
});

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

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

  // Locale eksplisit dari params: tanpa ini getMessages membaca header
  // request dan memaksa rendering dinamis.
  const messages = await getMessages({ locale });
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
    <html
      lang={locale}
      suppressHydrationWarning
      className={`dark ${geistSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
      data-theme="catppuccin-mocha"
    >
      <head>
        <link rel="alternate" type="application/rss+xml" title="Febiyanto Rizki Qurbandi — Blog" href="/feed.xml" />
        {/* Sumber TUNGGAL failsafe loader (salinan di globals.css dihapus
            agar tidak desync). Aturan was-booted hanya ada di sini. */}
        <style dangerouslySetInnerHTML={{ __html: `html.was-booted [data-loader]{display:none}@media (prefers-reduced-motion: reduce){[data-loader]{display:none}}@keyframes loader-failsafe{to{opacity:0;visibility:hidden}}[data-loader]{animation:loader-failsafe .4s ease 4s forwards}` }} />
        {/* Failsafe boot-gagal FadeSection: sumber TUNGGAL di sini (bukan
            globals.css) agar kebal cache/pipeline CSS dev — pola sama
            dengan loader di atas. html.hydrated (dipasang PageTransition
            saat JS berhasil boot) mematikan animasi supaya scroll-reveal
            normal tidak terpengaruh pembaca lambat. */}
        <style dangerouslySetInnerHTML={{ __html: `[data-fade-section].opacity-0{animation:fade-section-failsafe .01s linear 6s forwards}html.hydrated [data-fade-section].opacity-0{animation:none}@keyframes fade-section-failsafe{to{opacity:1;translate:0px 0px;transform:translateY(0)}}@media (prefers-reduced-motion: reduce){[data-fade-section].opacity-0{animation-delay:0s}}` }} />
        {/* Fallback no-JS sekali untuk semua instans: FadeSection terlihat
            penuh (termasuk properti `translate` Tailwind v4), dan skeleton
            widget disembunyikan daripada tampak seperti loading rusak abadi. */}
        <noscript>
          <style>{`[data-fade-section]{opacity:1 !important;translate:none !important;transform:none !important}[data-widget-skeletons]{display:none !important}`}</style>
        </noscript>
        {/* Inisialisasi tema SEBELUM body ter-parse (parser-blocking,
            tanpa FOUC). Script eksternal same-origin: lolos CSP statis
            'self' tanpa nonce (nonce per-request hanya untuk route
            data-dinamis — lihat proxy.ts). Kelas was-booted dari file
            ini dibaca failsafe loader. */}
        <script src="/theme-init.js" suppressHydrationWarning />
      </head>
      <body className="min-h-full" suppressHydrationWarning>
        <Script id="sw-register" src="/sw-register.js" strategy="afterInteractive" />
        <a
          href="#main-content"
          className="fixed left-2 top-2 z-[9999] -translate-y-16 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg transition-transform focus:translate-y-0 print:hidden"
        >
          {locale === "id" ? "Lewati ke konten" : "Skip to content"}
        </a>
        <LoadingScreen locale={locale as "en" | "id"} />
        <Providers>
          <I18nProvider locale={locale} messages={messages}>
            <script
              suppressHydrationWarning
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
            />
            {children}
            <ShortcutModalLazy />
          </I18nProvider>
        </Providers>
      </body>
    </html>
  );
}
