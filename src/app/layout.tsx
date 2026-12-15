import type { Metadata } from "next";
import Script from "next/script";
import { headers } from "next/headers";
import { Geist, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { LoadingScreen } from "@/components/ui/loading-screen";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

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

export const metadata: Metadata = {
  // metadataBase di root layout (bukan hanya locale layout) agar URL
  // og:image file-based per-route tidak jatuh ke default localhost:3000.
  metadataBase: new URL(SITE_URL),
  title: "Febiyanto Rizki Qurbandi Portfolio",
  description:
    "Personal portfolio of Febiyanto Rizki Qurbandi — Software Engineer and Linux Enthusiast.",
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: "id_ID",
    siteName: "Febiyanto Rizki Qurbandi Portfolio",
  },
};

function extractNonce(headerStore: Headers) {
  return (
    headerStore.get("x-nonce") ??
    headerStore.get("Content-Security-Policy")?.match(/'nonce-([^']+)'/)?.[1]
  );
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Nonce di-generate oleh middleware per-request dan dikirim via x-nonce header.
  // Next.js otomatis menambahkan nonce ini ke framework scripts (hydration, __NEXT_DATA__).
  const headerStore = await headers();
  const nonce = extractNonce(headerStore);

  // Bahasa dokumen mengikuti locale aktif (sebelumnya selalu "en" —
  // screen-reader untuk halaman /id salah ucap seluruh isi).
  const rawLocale =
    headerStore.get("x-next-intl-locale") ??
    headerStore.get("cookie")?.match(/NEXT_LOCALE=(en|id)/)?.[1] ??
    "en";
  const locale = rawLocale === "id" ? "id" : "en";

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
        <style dangerouslySetInnerHTML={{ __html: `html.was-booted [data-loader]{display:none}@keyframes loader-failsafe{to{opacity:0;visibility:hidden}}[data-loader]{animation:loader-failsafe .4s ease 4s forwards}` }} />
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
        {/* Script inisialisasi tema kini lewat next/script
            beforeInteractive di body (id theme-init): <script> mentah
            dari komponen React memicu warning React 19 dan tidak
            dijalankan saat rendering di client. */}
      </head>
      <body className="min-h-full" suppressHydrationWarning>
        {/* Inisialisasi tema SEBELUM hydration: beforeInteractive
            menyuntikkan tag ini ke head HTML awal (eksekusi sama
            seperti <script> mentah lama), tanpa warning React.
            Kelas was-booted dari sini dibaca failsafe loader. */}
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');var m=document.documentElement;if(t){m.setAttribute('data-theme',t);var d=t.endsWith('light')||t==='catppuccin-latte'||t==='tokyo-day'||t==='gruvbox-light'||t==='solarized-light';if(d){m.classList.remove('dark');m.classList.add('light');m.style.colorScheme='light'}else{m.classList.add('dark');m.classList.remove('light');m.style.colorScheme='dark'}}if(sessionStorage.getItem('__booted')){m.classList.add('was-booted')}}catch(e){}`,
          }}
        />
        <Script
          id="sw-register"
          nonce={nonce}
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            // SW hanya di production: di dev, cache-first SW menyajikan chunk
            // Turbopack lama ("module factory is not available" setelah ganti import).
            __html: `if('serviceWorker'in navigator&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1'){navigator.serviceWorker.register('/sw.js')}else if('serviceWorker'in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister()})})}`,
          }}
        />
        <a
          href="#main-content"
          className="fixed left-2 top-2 z-[9999] -translate-y-16 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg transition-transform focus:translate-y-0"
        >
          {locale === "id" ? "Lewati ke konten" : "Skip to content"}
        </a>
        <LoadingScreen locale={locale} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
