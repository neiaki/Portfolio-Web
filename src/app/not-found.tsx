import { headers } from "next/headers";
import type { Metadata } from "next";
import { NotFoundRoot } from "@/components/layout/not-found-root";

// Lihat [locale]/not-found.tsx — 404 root juga tidak boleh mewarisi meta
// home; komponen terminalnya dipindah ke client component terpisah.
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const locale = h.get("x-next-intl-locale") === "id" ? "id" : "en";
  return {
    title: { absolute: locale === "id" ? "Halaman Tidak Ditemukan" : "Page Not Found" },
    description:
      locale === "id"
        ? "Sepertinya halaman yang kamu tuju tidak tersedia — URL mungkin salah ketik atau halaman sudah dipindahkan."
        : "The page you're looking for isn't available — the URL might be mistyped or the page has been moved.",
    // robots: Next otomatis memberi noindex pada halaman 404 — deklarasi
    // eksplisit di sini menghasilkan DUA tag meta robots (terverifikasi).
  };
}

export default async function NotFound() {
  const h = await headers();
  const initialLocale = h.get("x-next-intl-locale") === "id" ? "id" : "en";
  return <NotFoundRoot initialLocale={initialLocale} />;
}
