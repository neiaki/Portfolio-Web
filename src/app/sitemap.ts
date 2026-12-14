import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog";
import { getProjects } from "@/lib/data";
import { canonicalUrl } from "@/lib/seo";

export const revalidate = 3600;

const LOCALES = ["en", "id"] as const;

function languagesFor(path: string) {
  return {
    en: canonicalUrl("en", path),
    id: canonicalUrl("id", path),
    "x-default": canonicalUrl("en", path),
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = ["/", "/project", "/blog", "/certificates", "/tools", "/contact", "/donate", "/uses", "/changelog", "/privacy", "/terms"];

  const entries: MetadataRoute.Sitemap = [];

  for (const route of staticRoutes) {
    // lastModified statis tidak diisi: tanggal "sekarang" yang selalu berubah
    // diabaikan crawler. Satu entri per path dengan alternates.languages.
    entries.push({
      url: canonicalUrl("en", route),
      alternates: { languages: languagesFor(route) },
      changeFrequency: route === "/" ? "daily" : "weekly",
      priority: route === "/" ? 1 : 0.8,
    });
  }

  // Blog posts — konten hanya Bahasa Inggris, hreflang id tidak dipasangkan.
  for (const post of getAllPosts()) {
    const path = `/blog/${post.slug}`;
    entries.push({
      url: canonicalUrl("en", path),
      alternates: {
        languages: {
          en: canonicalUrl("en", path),
          "x-default": canonicalUrl("en", path),
        },
      },
      lastModified: new Date(post.date),
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }

  // Projects (Go → Supabase → GitHub). Skema projects tidak punya updated_at,
  // jadi created_at tetap dipakai sebagai sinyal terakhir berubah yang tersedia.
  try {
    const projects = await getProjects();
    for (const project of projects) {
      const path = `/project/${project.slug}`;
      entries.push({
        url: canonicalUrl("en", path),
        alternates: { languages: languagesFor(path) },
        lastModified: new Date(project.created_at),
        changeFrequency: "monthly",
        priority: project.is_featured ? 0.9 : 0.7,
      });
    }
  } catch {
    // Silent fail — kembalikan static entries saja
  }

  return entries;
}
