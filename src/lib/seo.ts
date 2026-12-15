// Helper URL kanonis untuk SEO.
//
// Routing memakai localePrefix "as-needed": locale default "en" disajikan
// TANPA prefix (/blog), sedangkan /en/blog adalah URL yang 307-redirect ke
// /blog. Canonical/sitemap/hreflang karena itu tidak boleh memakai prefix
// untuk "en" — persis pola yang sudah dipakai header Link middleware.
// Env kosong (umum di Docker build tanpa build-arg) harus jatuh ke default —
// `??` saja tidak cukup karena "" bukan nullish, dan `new URL("")` crash.
const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
export const SITE_URL = (rawSiteUrl ? rawSiteUrl : "https://nateeki.dev").replace(/\/+$/, "");

export type AppLocale = "en" | "id";

export function localizedPath(locale: string, path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (locale === "id") {
    return clean === "/" ? "/id" : `/id${clean}`;
  }
  return clean;
}

export function canonicalUrl(locale: string, path = "/"): string {
  const p = localizedPath(locale, path);
  return p === "/" ? SITE_URL : `${SITE_URL}${p}`;
}

import type { Metadata } from "next";

/**
 * Metadata lengkap satu halaman sekunder: title/description sendiri,
 * canonical+hreflang, dan OpenGraph/Twitter yang konsisten (url canonical,
 * gambar /api/og yang sama untuk og:image dan twitter:image).
 * Dulu halaman sekunder mewarisi og:title/description/url dari home.
 */
export function pageMetadata(
  locale: string,
  path: string,
  title: string,
  description: string,
): Metadata {
  const ogImage = `/api/og?title=${encodeURIComponent(title)}&desc=${encodeURIComponent(description)}`;
  return {
    title,
    description,
    alternates: alternates(locale, path),
    openGraph: {
      type: "website",
      locale: locale === "id" ? "id_ID" : "en_US",
      alternateLocale: locale === "id" ? "en_US" : "id_ID",
      url: canonicalUrl(locale, path),
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export function alternates(locale: string, path = "/") {
  return {
    canonical: canonicalUrl(locale, path),
    languages: {
      en: canonicalUrl("en", path),
      id: canonicalUrl("id", path),
      "x-default": canonicalUrl("en", path),
    },
  };
}
