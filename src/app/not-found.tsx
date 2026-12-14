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
    robots: { index: false, follow: false },
  };
}

export default function NotFound() {
  return <NotFoundRoot />;
}
