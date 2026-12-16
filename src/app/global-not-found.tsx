import { headers } from "next/headers";
import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import "@/app/globals.css";
import { NotFoundRoot } from "@/components/layout/not-found-root";

// 404 global untuk URL yang tidak cocok dengan route mana pun. File ini
// WAJIB mendefinisikan <html> dan <body> sendiri dan mengimpor globals.css
// karena ia melewati rendering layout normal — root layout kita hanya
// passthrough dan <html>/<body> hidup di [locale]/layout (segment dinamis
// tingkat atas), jadi not-found biasa ter-render tanpa html/body dan
// pengunjung hanya melihat overlay Runtime Error dev.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const locale = h.get("x-next-intl-locale") === "id" ? "id" : "en";
  const title = locale === "id" ? "Halaman Tidak Ditemukan" : "Page Not Found";
  return {
    title: { absolute: title },
    description:
      locale === "id"
        ? "Sepertinya halaman yang kamu tuju tidak tersedia — URL mungkin salah ketik atau halaman sudah dipindahkan."
        : "The page you're looking for isn't available — the URL might be mistyped or the page has been moved.",
  };
}

export default async function GlobalNotFound() {
  const h = await headers();
  const headerLocale = h.get("x-next-intl-locale");
  // Tanpa header locale (mis. jalur tak cocok yang tidak melewati
  // middleware intl), serahkan deteksi ke client dari pathname —
  // NotFoundRoot sudah punya cabang itu bila initialLocale absen.
  const initialLocale =
    headerLocale === "id" || headerLocale === "en" ? headerLocale : undefined;
  const locale = initialLocale ?? "en";
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`dark ${geistSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
      data-theme="catppuccin-mocha"
    >
      <body className="min-h-full" suppressHydrationWarning>
        <NotFoundRoot initialLocale={initialLocale} />
      </body>
    </html>
  );
}
