import { notFound } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Calendar, ChevronDown, Clock } from "lucide-react";
import { MainLayout } from "@/components/layout/main-layout";
import { TagChip } from "@/components/blog/tag-chip";
import { BlogLanguageSwitcher } from "@/components/blog/blog-language-switcher";
import { getPostBySlug, getAllPosts, type PostLocale } from "@/lib/blog";
import { compileMDX } from "@/lib/mdx";
import { CodeCopyInit } from "@/components/blog/code-copy";
import { ReadingProgress } from "@/components/blog/reading-progress";
import { TableOfContents } from "@/components/blog/table-of-contents";
import { extractHeadings } from "@/lib/mdx-utils";
import { safeJsonLd } from "@/lib/utils";
import { ShareButtons } from "@/components/blog/share-buttons";
import { ViewCount } from "@/components/blog/view-count";
import type { Metadata } from "next";
import { alternates, canonicalUrl, SITE_URL } from "@/lib/seo";


// Route statis penuh: HTML prerender + hash CSP (proxy.ts) agar cacheable.
export const dynamic = "force-static";
type Props = { params: Promise<{ locale: string; slug: string; content?: string[] }> };

// Bahasa konten artikel dipisah dari bahasa UI: segmen opsional
// /{content} menunjuk varian konten eksplisit pada UI yang sama
// (mis. /blog/<slug>/id = UI Inggris, isi Indonesia). Tanpa segmen,
// konten mengikuti locale UI seperti sebelumnya.
function requestedContentLocale(content: string[] | undefined, locale: string): PostLocale {
  const c = content?.[0];
  return c === "en" || c === "id" ? c : (locale as PostLocale);
}

export async function generateStaticParams() {
  const enPosts = getAllPosts("en");
  const idPosts = getAllPosts("id");
  const slugs = [...new Set([...enPosts, ...idPosts].map((p) => p.slug))];
  const enBySlug = new Map(enPosts.map((p) => [p.slug, p]));
  const out: { locale: string; slug: string; content?: string[] }[] = [];
  for (const locale of ["en", "id"] as const) {
    const other = locale === "en" ? "id" : "en";
    for (const slug of slugs) {
      // content: [] eksplisit untuk path default — entri tanpa kunci
      // content diabaikan Next untuk catch-all opsional (nol instance).
      out.push({ locale, slug, content: [] });
      // Varian konten eksplisit hanya digenerate bila varian lain itu
      // benar-benar terbit (hindari duplikat fallback EN di sufiks).
      const enPost = enBySlug.get(slug);
      const otherPublished =
        other === "id"
          ? (enPost?.availableLocales?.includes("id") ?? false)
          : enPost !== undefined;
      if (otherPublished) out.push({ locale, slug, content: [other] });
    }
  }
  return out;
}

export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale, content } = await params;
  const post = getPostBySlug(slug, requestedContentLocale(content, locale));
  // Draft/tidak ada: jangan bocorkan judul draft ke <title> soft-404.
  if (!post?.published) return { title: "Not Found" };
  const postPath = `/blog/${slug}`;
  // Canonical selalu ke URL default bahasa KONTEN aktual (tanpa sufiks)
  // — halaman sufiks adalah varian tampilan dari konten yang sama.
  const canonical = canonicalUrl((post.locale ?? requestedContentLocale(content, locale)) as PostLocale, postPath);
  const languages: Record<string, string> = {
    en: canonicalUrl("en", postPath),
    "x-default": canonicalUrl("en", postPath),
  };
  if (post.availableLocales?.includes("id")) {
    languages.id = canonicalUrl("id", postPath);
  }
  const isId = post.locale === "id";
  const hasAlternate = (post.availableLocales?.length ?? 0) > 1;
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical, languages },
    openGraph: {
      url: canonical,
      locale: isId ? "id_ID" : "en_US",
      alternateLocale: hasAlternate ? (isId ? "en_US" : "id_ID") : undefined,
      title: post.title,
      description: post.description,
      type: "article",
      publishedTime: post.date,
      tags: post.tags,
      images: [{ url: `/api/og?title=${encodeURIComponent(post.title)}&desc=${encodeURIComponent(post.description)}&tag=Blog`, width: 1200, height: 630, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
      creator: "@nateeki",
      images: [`/api/og?title=${encodeURIComponent(post.title)}&desc=${encodeURIComponent(post.description)}&tag=Blog`],
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { locale, slug, content } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  const requestedContent = requestedContentLocale(content, locale);
  const post = getPostBySlug(slug, requestedContent);

  if (!post || !post.published) notFound();

  // Bahasa konten aktual post (bisa beda dari UI bila varian diminta
  // via sufiks /{content} atau fallback tak tersedia). Canonical tetap
  // URL default bahasa konten ini (metadata).
  const contentLocale = (post.locale ?? requestedContent) as PostLocale;
  const tNav = await getTranslations({ locale: contentLocale, namespace: "nav" });
  const tBlogBase = await getTranslations({ locale: contentLocale, namespace: "blog" });

  const Content = await compileMDX(post.content);
  const headings = extractHeadings(post.content);

  const wordCount = post.content.trim().split(/\s+/).length;
  const readTime = Math.max(1, Math.ceil(wordCount / 200));

  // Related posts: share at least 1 tag, exclude self
  const allPosts = getAllPosts(locale as PostLocale);
  const related = allPosts
    .filter((p) => p.slug !== slug && p.tags.some((t) => post.tags.includes(t)))
    .slice(0, 3);

  const baseUrl = SITE_URL;
  const postUrl = canonicalUrl(contentLocale, `/blog/${slug}`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    author: {
      "@type": "Person",
      name: "Febiyanto Rizki Qurbandi",
      url: baseUrl,
    },
    publisher: {
      "@type": "Person",
      name: "Febiyanto Rizki Qurbandi",
      url: baseUrl,
    },
    url: postUrl,
    keywords: post.tags.join(", "),
    inLanguage: contentLocale === "id" ? "id-ID" : "en-US",
    timeRequired: `PT${readTime}M`,
  };

  // Breadcrumb mengikuti bahasa konten aktual (URL + nama terlokalisasi),
  // supaya semua item konsisten dalam satu hierarki URL.
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: tNav("home"), item: canonicalUrl(contentLocale, "/") },
      { "@type": "ListItem", position: 2, name: tBlogBase("title"), item: canonicalUrl(contentLocale, "/blog") },
      { "@type": "ListItem", position: 3, name: post.title, item: postUrl },
    ],
  };

  return (
    <MainLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }}
      />
      <ReadingProgress />
      <CodeCopyInit />

      <div className="flex gap-8">
        {/* Main content */}
        <div className="flex flex-col gap-6 flex-1 min-w-0">
          {/* Back + switcher bahasa khusus artikel ini */}
          <div className="flex items-center justify-between gap-3">
            <Link
              href={`/${locale}/blog`}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("backToBlog")}
            </Link>
            <BlogLanguageSwitcher
              slug={slug}
              uiLocale={locale as PostLocale}
              activeLocale={(post.locale ?? contentLocale) as PostLocale}
              availableLocales={post.availableLocales ?? [contentLocale as PostLocale]}
              groupLabel={tNav("language")}
              unavailableTitle={t("translationNotAvailable")}
              currentLabel={t("currentLanguage")}
            />
          </div>

          {/* Header */}
          <div className="flex flex-col gap-3">
            <h1 className="text-2xl font-bold text-foreground leading-snug">{post.title}</h1>
            <p className="text-muted-foreground leading-relaxed">{post.description}</p>
            {requestedContent !== post.locale && (
              <p className="text-xs text-muted-foreground">
                {locale === "id"
                  ? `Catatan: artikel ini ditulis dalam Bahasa ${post.locale === "id" ? "Indonesia" : "Inggris"}.`
                  : `Note: this article is written in ${post.locale === "id" ? "Indonesian" : "English"}.`}
              </p>
            )}

            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {t("publishedOn")}{" "}
                {new Date(post.date).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {readTime} {t("minRead")}
              </span>
              <ViewCount slug={slug} />
            </div>

            {post.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {post.tags.map((tag) => (
                  <TagChip key={tag} tag={tag} className="text-xs" />
                ))}
              </div>
            )}
          </div>

          <hr className="border-border" />

          {/* TOC mobile/tablet: rail desktop hanya tampil di xl+. Varian
              <details> tertutup di bawah xl supaya artikel panjang tetap
              bisa dilompati tanpa memakan ruang baca. */}
          {headings.length > 0 && (
            <details className="xl:hidden mb-6 rounded-xl border border-border bg-card px-4 py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
                {t("tocLabel")}
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </summary>
              <div className="pt-3">
                <TableOfContents headings={headings} hideLabel />
              </div>
            </details>
          )}

          {/* MDX Content */}
          <article lang={post.locale} className="prose prose-sm max-w-none dark:prose-invert
            prose-headings:font-semibold prose-headings:text-foreground prose-headings:scroll-mt-20
            prose-h2:text-xl prose-h2:mt-10 prose-h3:text-base prose-h3:mt-8
            prose-p:text-muted-foreground prose-p:leading-relaxed
            prose-a:text-primary prose-a:no-underline hover:prose-a:underline
            prose-strong:text-foreground
            prose-code:text-primary prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-[0.85em] prose-code:font-normal prose-code:before:content-none prose-code:after:content-none
            prose-pre:bg-muted prose-pre:border prose-pre:border-border prose-pre:rounded-xl prose-pre:p-0
            prose-blockquote:border-primary/30 prose-blockquote:text-muted-foreground
            prose-hr:border-border
            prose-th:text-foreground prose-td:text-muted-foreground
            prose-img:rounded-xl prose-img:border prose-img:border-border
          ">
            <Content />
          </article>

          <hr className="border-border" />

          {/* Share */}
          <ShareButtons title={post.title} url={postUrl} />

          {/* Related posts */}
          {related.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-foreground">{t("relatedPosts")}</h2>
              <div className="flex flex-col gap-2">
                {related.map((p) => (
                  <Link
                    key={p.slug}
                    href={`/${locale}/blog/${p.slug}`}
                    className="group flex flex-col gap-1 rounded-lg border border-border/40 bg-card px-4 py-3 transition-all hover:border-primary/30 hover:-translate-y-0.5"
                  >
                    <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                      {p.title}
                    </span>
                    <span className="text-xs text-muted-foreground line-clamp-1">{p.description}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky ToC sidebar — only on wide screens */}
        {headings.length > 0 && (
          <aside aria-label={t("tocLabel")} className="hidden xl:flex flex-col gap-2 w-52 shrink-0">
            <div className="sticky top-6">
              <TableOfContents headings={headings} />
            </div>
          </aside>
        )}
      </div>
    </MainLayout>
  );
}
