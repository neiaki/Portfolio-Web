import { getTranslations } from "next-intl/server";
import { BlogPageClient } from "@/components/blog/blog-page-client";
import { MainLayout } from "@/components/layout/main-layout";
import { getAllPosts, type PostLocale } from "@/lib/blog";
import type { Metadata } from "next";
import { alternates, canonicalUrl, SITE_URL } from "@/lib/seo";


// Route statis penuh: HTML prerender + hash CSP (proxy.ts) agar cacheable.
export const dynamic = "force-static";
type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ source?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  const baseUrl = SITE_URL;
  const isId = locale === "id";
  const description = isId
    ? "Tulisan tentang software engineering, Linux, dan hal-hal yang saya pelajari."
    : "Writing about software engineering, Linux, and things I learn along the way.";
  return {
    title: t("title"),
    description,
    alternates: alternates(locale, "/blog"),
    openGraph: {
      url: canonicalUrl(locale, "/blog"),
      locale: locale === "id" ? "id_ID" : "en_US",
      alternateLocale: locale === "id" ? "en_US" : "id_ID",
      title: t("title"),
      description,
      type: "website",
      images: [{ url: `/api/og?title=${encodeURIComponent(t("title"))}&desc=${encodeURIComponent(description)}&tag=Blog`, width: 1200, height: 630, alt: t("title") }],
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description,
      creator: "@nateeki",
    },
  };
}

export default async function BlogPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { source } = await searchParams;
  // Daftar post lokal dirender di server (SSR) agar link/judul ada di HTML
  // awal untuk crawler — sisanya (tab Dev.to/Medium) tetap client-side.
  // Varian konten mengikuti locale URL (fallback EN bila belum ada).
  const initialPosts = getAllPosts(locale as PostLocale);
  // Tab awal diteruskan sebagai prop (bukan useSearchParams di client):
  // CSR bailout halaman itu memisahkan entry graph dan menduplikasi
  // chunk modul bersama di /blog. MainLayout juga di server di sini
  // (boundary server→client sekali, seperti home).
  const initialSource =
    source === "devto" || source === "medium" ? source : "posts";
  return (
    <MainLayout>
      <BlogPageClient
        initialPosts={initialPosts}
        initialSource={initialSource}
      />
    </MainLayout>
  );
}
