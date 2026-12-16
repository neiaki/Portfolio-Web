import { headers } from "next/headers";
import type { Metadata } from "next";
import { UnauthorizedRoot } from "@/components/layout/unauthorized-root";

// 401 root mengikuti pola not-found root: metadata absolut sederhana dari
// server component ini, terminalnya client component terpisah.
// Halaman ini belum terpicu kode produksi mana pun (belum ada auth/login
// atau rute terlindungi) sampai fitur auth dibuat kelak.
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const locale = h.get("x-next-intl-locale") === "id" ? "id" : "en";
  const title = locale === "id" ? "Akses Ditolak" : "Unauthorized";
  return {
    title: { absolute: title },
    description:
      locale === "id"
        ? "Halaman ini memerlukan izin masuk, dan web ini belum menyediakan halaman login."
        : "This page requires sign-in permission, and this site doesn't have a sign-in page yet.",
  };
}

export default async function Unauthorized() {
  const h = await headers();
  const initialLocale = h.get("x-next-intl-locale") === "id" ? "id" : "en";
  return <UnauthorizedRoot initialLocale={initialLocale} />;
}
