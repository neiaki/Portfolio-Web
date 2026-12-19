import fs from "fs";
import path from "path";
import matter from "gray-matter";

const CONTENT_DIR = path.join(process.cwd(), "content/blog");

export type PostLocale = "en" | "id";

const LOCALE_DIRS: Record<PostLocale, string> = {
  en: CONTENT_DIR,
  id: path.join(CONTENT_DIR, "id"),
};

export interface PostMeta {
  slug: string;
  title: string;
  description: string;
  date: string;
  tags: string[];
  published: boolean;
  readTime: number;
  /** Locale konten varian ini (selalu diisi lib; opsional untuk fixture). */
  locale?: PostLocale;
  /** Varian terbit yang tersedia untuk slug ini. */
  availableLocales?: PostLocale[];
}

export interface Post extends PostMeta {
  content: string;
}

// Cache hasil parse per path absolut: build dan request API berulang
// memanggil getAllPosts/getPostBySlug untuk file yang sama, jadi parse
// ulang gray-matter + hitung kata dibuang. Validasi mtimeMs + size dari
// statSync menjaga kesegaran tanpa membaca isi file saat tidak berubah.
const postCache = new Map<
  string,
  { mtimeMs: number; size: number; post: Post }
>();

// Salinan dangkal + tags baru agar pemanggil tidak bisa memutasi entri cache.
function clonePost(post: Post): Post {
  return { ...post, tags: [...post.tags] };
}

function parsePostAt(dir: string, slug: string, locale: PostLocale): Post | null {
  if (!/^[a-z0-9-]+$/i.test(slug)) return null;
  const filePath = path.join(dir, `${slug}.mdx`);
  if (!filePath.startsWith(CONTENT_DIR + path.sep)) return null;

  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return null;
  }

  const cached = postCache.get(filePath);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    return clonePost(cached.post);
  }

  const raw = fs.readFileSync(filePath, "utf-8");
  const { data, content } = matter(raw);

  const wordCount = content.trim().split(/\s+/).length;

  const post: Post = {
    slug,
    title: String(data.title ?? ""),
    description: String(data.description ?? ""),
    date: String(data.date ?? ""),
    tags: Array.isArray(data.tags) ? data.tags : [],
    published: data.published !== false,
    readTime: Math.max(1, Math.ceil(wordCount / 200)),
    locale,
    content,
  };
  postCache.set(filePath, { mtimeMs: stat.mtimeMs, size: stat.size, post });
  return clonePost(post);
}

// Logika murni pemilihan varian — diekspor agar bisa diuji unit
// tanpa menyentuh filesystem. EN adalah basis bahasa sumber:
// URL /en selalu mengambil varian EN bila ada. URL /id mengambil
// varian ID bila terbit, selain itu fallback EN (canonical tetap EN
// — lihat metadata halaman detail).
export function pickVariantFrom(
  en: Post | null,
  id: Post | null,
  locale: PostLocale,
): Post | null {
  const availableLocales = [en, id]
    .filter((p): p is Post => p !== null && p.published)
    .map((p) => p.locale as PostLocale);
  const chosen =
    locale === "id" ? (id?.published ? id : (en ?? id)) : (en ?? id);
  return chosen ? { ...chosen, availableLocales } : null;
}

function pickVariant(slug: string, locale: PostLocale): Post | null {
  return pickVariantFrom(
    parsePostAt(LOCALE_DIRS.en, slug, "en"),
    parsePostAt(LOCALE_DIRS.id, slug, "id"),
    locale,
  );
}

function listSlugs(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => f.replace(/\.mdx$/, ""));
}

export function getAllPosts(locale: PostLocale = "en"): PostMeta[] {
  const slugs = [
    ...new Set([...listSlugs(LOCALE_DIRS.en), ...listSlugs(LOCALE_DIRS.id)]),
  ];

  return slugs
    .map((slug) => pickVariant(slug, locale))
    .filter((p): p is Post => p !== null && p.published)
    .sort((a, b) => (a.date > b.date ? -1 : 1))
    .map(({ content: _content, ...meta }) => meta);
}

export function getPostBySlug(
  slug: string,
  locale: PostLocale = "en",
): Post | null {
  return pickVariant(slug, locale);
}
