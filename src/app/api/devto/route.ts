import { NextResponse } from "next/server";

export const revalidate = 1800;

const DEVTO_USERNAME = process.env.DEVTO_USERNAME ?? "nateeki";

// Sengaja TANPA mock fallback: artikel mock dengan url "#" membuat
// kartu yang tidak bisa dibuka. Username tanpa artikel → [] jujur
// (UI menampilkan keadaan kosong); upstream gagal → 502 agar UI
// menampilkan error + retry.
export async function GET() {
  try {
    const res = await fetch(
      `https://dev.to/api/articles?username=${DEVTO_USERNAME}&per_page=10`,
      { next: { revalidate } }
    );

    if (!res.ok) throw new Error(`Dev.to API error: ${res.status}`);

    const articles = await res.json();

    if (!Array.isArray(articles)) {
      throw new Error("Dev.to response bukan array");
    }

    return NextResponse.json(
      articles.map((a: Record<string, unknown>) => ({
        id: a.id,
        title: a.title,
        description: a.description,
        url: a.url,
        published_at: a.published_at,
        reading_time: a.reading_time_minutes,
        cover_image: a.cover_image,
        tags: a.tag_list,
      }))
    );
  } catch {
    return NextResponse.json(
      { error: "devto upstream unavailable" },
      { status: 502 },
    );
  }
}
