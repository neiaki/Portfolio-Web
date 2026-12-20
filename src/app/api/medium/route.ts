import { NextResponse } from "next/server";

export const revalidate = 300;

const MEDIUM_USERNAME = process.env.MEDIUM_USERNAME ?? "nateeki";

function extractFirstImage(html: string): string | null {
  const match = html.match(/src="(https:\/\/cdn-images[^"]+)"/i)
    ?? html.match(/<img[^>]+src="([^"]+)"/i);
  return match?.[1] ?? null;
}

function extractText(html: string): string {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&[^;]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 220 ? text.slice(0, 220) + "…" : text;
}

function getCdata(node: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?(.*?)(?:\\]\\]>)?<\\/${tag}>`, "s");
  return node.match(re)?.[1]?.trim() ?? "";
}

// Tanpa mock: feed gagal → 502, feed valid kosong → []. Artikel
// palsu dengan tanggal karangan tidak pernah disajikan sebagai asli.

export async function GET() {
  try {
    const res = await fetch(`https://medium.com/feed/@${MEDIUM_USERNAME}`, {
      next: { revalidate },
      headers: { "User-Agent": "Mozilla/5.0 (compatible; RSS reader)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "medium upstream unavailable" },
        { status: 502 },
      );
    }

    const xml = await res.text();
    if (!xml.includes("<channel")) {
      return NextResponse.json(
        { error: "medium upstream unavailable" },
        { status: 502 },
      );
    }

    // Split by <item> tags to parse each article; feed valid tanpa
    // artikel menghasilkan [] jujur lewat mapping di bawah.
    const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

    const articles = itemMatches.slice(0, 10).map((item, i) => {
      const title = getCdata(item, "title");
      const link  = getCdata(item, "link") || (item.match(/<link>([^<]+)<\/link>/)?.[1] ?? "");
      const pubDate = getCdata(item, "pubDate");
      const content = getCdata(item, "content:encoded");
      const desc    = getCdata(item, "description");
      const categories = [...item.matchAll(/<category><!\[CDATA\[([^\]]+)\]\]><\/category>/g)].map(m => m[1]);

      const cover_image = extractFirstImage(content) ?? extractFirstImage(desc) ?? null;

      return {
        id: i + 1,
        title,
        description: extractText(content || desc),
        url: link,
        published_at: pubDate,
        cover_image,
        tags: categories,
      };
    });

    return NextResponse.json(articles);
  } catch {
    return NextResponse.json(
      { error: "medium upstream unavailable" },
      { status: 502 },
    );
  }
}
