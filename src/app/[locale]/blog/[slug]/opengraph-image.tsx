import { notFound } from "next/navigation";
import { makeOgImage } from "@/lib/og-image";
import { getPostBySlug, getAllPosts } from "@/lib/blog";

type Props = { params: Promise<{ slug: string; locale?: string }> };

export async function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export const alt = "Blog post";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function BlogPostOgImage({ params }: Props) {
  const { slug, locale } = await params;
  const post = getPostBySlug(slug, locale === "id" ? "id" : "en");
  // Draft/tidak ada: jangan bocorkan judul+deskripsi lewat OG image.
  if (!post?.published) notFound();
  const title = post.title;
  const subtitle = post.description;
  return makeOgImage(title, subtitle, "#cba6f7");
}
