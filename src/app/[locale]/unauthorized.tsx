import { headers } from "next/headers";
import type { Metadata } from "next";
import { UnauthorizedLocale } from "@/components/layout/unauthorized-locale";

// Pasangan locale dari app/unauthorized.tsx, mengikuti pola
// [locale]/not-found.tsx: metadata absolut sederhana dari server
// component ini, terminalnya client component terpisah. Dibutuhkan
// karena unauthorized() dari segmen [locale] dengan file root saja
// ter-render di luar [locale]/layout — tanpa globals.css dan dengan
// locale header yang salah pada probe (terbukti via screenshot).
// Belum ada pemanggilan unauthorized() produksi sampai fitur auth dibuat.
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
  return <UnauthorizedLocale initialLocale={initialLocale} />;
}
