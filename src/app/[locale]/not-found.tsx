import { headers } from "next/headers";
import type { Metadata } from "next";
import { NotFoundLocale } from "@/components/layout/not-found-locale";

// Halaman 404 tidak boleh mewarisi meta home (title/canonical/og milik
// beranda) — agen SEO wave-5/6 menemukan <title> 404 = title home.
// Komponen terminalnya client; metadata harus dari server component ini.
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const locale = h.get("x-next-intl-locale") === "id" ? "id" : "en";
  return {
    title: { absolute: locale === "id" ? "Halaman Tidak Ditemukan" : "Page Not Found" },
    robots: { index: false, follow: false },
  };
}

export default function NotFound() {
  return <NotFoundLocale />;
}
