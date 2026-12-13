import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

const BASE = SITE_URL;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/api/og"], disallow: ["/api/"] },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
