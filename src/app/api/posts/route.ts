import { NextResponse } from "next/server";
import { getAllPosts, type PostLocale } from "@/lib/blog";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

export function GET(request: Request) {
  const localeParam = new URL(request.url).searchParams.get("locale");
  const locale: PostLocale = localeParam === "id" ? "id" : "en";
  const posts = getAllPosts(locale);
  return NextResponse.json(posts);
}
