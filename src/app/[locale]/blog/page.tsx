import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { BlogPageClient } from "@/components/blog/blog-page-client";
import { getAllPosts } from "@/lib/blog";
import type { Metadata } from "next";
import { alternates, canonicalUrl, SITE_URL } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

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

export default function BlogPage() {
  // Daftar post lokal dirender di server (SSR) agar link/judul ada di HTML
  // awal untuk crawler — sisanya (tab Dev.to/Medium) tetap client-side.
  const initialPosts = getAllPosts();
  return (
    <Suspense>
      <BlogPageClient initialPosts={initialPosts} />
    </Suspense>
  );
}
