import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";

// Root layout kini passthrough: <html>/<body> dirender [locale]/layout
// yang menerima locale dari params SEGMENT (bukan headers()) — pola
// next-intl untuk rendering statik. Membaca headers() di root layout
// (dulu untuk nonce + locale) memaksa SELURUH halaman dinamis.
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
