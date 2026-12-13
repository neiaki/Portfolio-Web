// Helper URL kanonis untuk SEO.
//
// Routing memakai localePrefix "as-needed": locale default "en" disajikan
// TANPA prefix (/blog), sedangkan /en/blog adalah URL yang 307-redirect ke
// /blog. Canonical/sitemap/hreflang karena itu tidak boleh memakai prefix
// untuk "en" — persis pola yang sudah dipakai header Link middleware.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://nateeki.dev"
).replace(/\/+$/, "");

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
