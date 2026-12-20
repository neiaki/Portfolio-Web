import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Hash CSP route statis: digenerate postbuild dari HTML prerender
// (scripts/gen-csp-hashes.mjs) — inline flight scripts kontennya tetap
// per-build, jadi hash harus ikut build yang sama. Runtime nodejs
// proxy bisa membaca file ini sekali (dev: fallback 'unsafe-inline').
// Bentuk file: { routes: { "<locale>:<barePath>": string[], "*global*": string[] } }
let cachedHashRoutes: Record<string, string[]> | null = null;
function loadCspHashRoutes(): Record<string, string[]> {
  if (cachedHashRoutes) return cachedHashRoutes;
  try {
    const raw = JSON.parse(
      readFileSync(join(process.cwd(), "public", "csp-hashes.json"), "utf8"),
    ) as { routes?: Record<string, string[]>; hashes?: string[] };
    cachedHashRoutes = raw.routes ?? (raw.hashes ? { "*": raw.hashes } : {});
  } catch {
    cachedHashRoutes = {};
  }
  return cachedHashRoutes;
}

function hashesForRoute(locale: "en" | "id", barePath: string): string[] {
  const routes = loadCspHashRoutes();
  const own = routes[`${locale}:${barePath}`] ?? routes[`*:${barePath}`] ?? [];
  const global = routes["*global*"] ?? [];
  return [...new Set([...own, ...global])];
}

// Prefix route statis (HTML prerender + hash CSP, cacheable). Route
// lain — project/certificates (fetch data runtime) dan semua path
// tak dikenal/404 — memakai nonce per-request seperti sebelumnya.
const STATIC_PREFIXES = [
  "/blog",
  "/books",
  "/tools",
  "/contact",
  "/donate",
  "/uses",
  "/changelog",
  "/privacy",
  "/terms",
];

function blogPostPublished(slug: string, locale: "en" | "id"): boolean {
  // Slug dari URL tidak dipercaya: hanya [a-z0-9-] yang boleh menyentuh fs.
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return false;
  // Locale id memakai varian id bila terbit, fallback EN terbit.
  const candidates =
    locale === "id"
      ? [`content/blog/id/${slug}.mdx`, `content/blog/${slug}.mdx`]
      : [`content/blog/${slug}.mdx`];
  for (const rel of candidates) {
    try {
      const head = readFileSync(join(process.cwd(), rel), "utf8").slice(0, 4000);
      if (/^published:\s*true\s*$/m.test(head)) return true;
    } catch {
      // file tidak ada — lanjut kandidat berikut
    }
  }
  return false;
}

// Varian konten eksplisit (/blog/<slug>/{content}): statis hanya bila
// varian ITU yang terbit — tanpa fallback (fallback hanya untuk URL
// default tanpa sufiks).
function blogVariantPublished(slug: string, content: "en" | "id"): boolean {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return false;
  const rel =
    content === "id" ? `content/blog/id/${slug}.mdx` : `content/blog/${slug}.mdx`;
  try {
    const head = readFileSync(join(process.cwd(), rel), "utf8").slice(0, 4000);
    return /^published:\s*true\s*$/m.test(head);
  } catch {
    return false;
  }
}

function isStaticRoute(barePath: string, locale: "en" | "id"): boolean {
  if (barePath === "" || barePath === "/") return true;
  for (const prefix of STATIC_PREFIXES) {
    if (barePath === prefix) return true;
    if (barePath.startsWith(`${prefix}/`)) {
      // Subpath di bawah prefix statis umumnya 404 (flight 404 unik per
      // URL sehingga mustahil di-hash) — nonce untuk itu. Satu-satunya
      // pengecualian: /blog/<slug> yang postnya terbit (prerendered SSG).
      if (prefix === "/blog") {
        const rest = barePath.slice("/blog/".length);
        const segs = rest.split("/");
        if (segs.length === 1) return blogPostPublished(segs[0], locale);
        if (segs.length === 2 && (segs[1] === "en" || segs[1] === "id")) {
          return blogVariantPublished(segs[0], segs[1]);
        }
      }
      return false;
    }
  }
  return false;
}

const intlMiddleware = createMiddleware(routing);

function buildCSP(nonce?: string, hashes: string[] = []): string {
  const isDev = process.env.NODE_ENV === "development";

  const directives = [
    // Fallback: tolak semua yang tidak tercakup direktif lain
    "default-src 'self'",

    // Scripts: hanya self + nonce'd scripts.
    // 'strict-dynamic' → script yang dimuat oleh nonce'd script (Next.js chunks) juga dipercaya
    // 'unsafe-eval' hanya di dev — React butuh eval() untuk debug/callstack reconstruction
    nonce
      // Tanpa 'strict-dynamic': strict-dynamic membuat browser mengabaikan
      // 'self', sehingga theme-init.js eksternal (tanpa nonce, dari layout
      // statis bersama) terblokir di route dinamis. 'self' + nonce tetap
      // memblokir inline asing dan script pihak ketiga.
      ? `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ""}`
      : isDev
        ? `script-src 'self' 'unsafe-inline' 'unsafe-eval'`
        : `script-src 'self'${hashes.map((h) => ` 'sha256-${h}'`).join("")}`,

    // Styles: 'unsafe-inline' diperlukan untuk React inline styles (style={{ ... }})
    // dan Framer Motion — tidak bisa dihindari tanpa refactor besar
    "style-src 'self' 'unsafe-inline'",

    // Gambar: termasuk domain dari widget yang pakai <img> langsung (bukan next/image)
    [
      "img-src 'self' data: blob:",
      "https://i.scdn.co",           // Spotify album art
      "https://mosaic.scdn.co",      // Spotify mosaic art
      "https://cdn.simpleicons.org", // Duolingo icon di widget
      "https://covers.openlibrary.org", // Book cover di NowReading
      // covers.openlibrary.org REDIRECT ke Internet Archive — CSP memeriksa
      // URL hasil redirect juga, jadi domain tujuan redirect wajib diizinkan
      // (tanpa ini gambar cover terblokir & hanya alt text yang tampil).
      "https://archive.org",
      "https://*.archive.org",
      "https://opengraph.githubassets.com", // GitHub OG (project fallback)
      "https://image.thum.io",       // Project thumbnail fallback
      "https://avatars.githubusercontent.com",
      "https://images.unsplash.com",
      "https://res.cloudinary.com",
      "https://miro.medium.com",           // Medium article cover images
      "https://cdn-images-1.medium.com",   // Medium article cover images (legacy CDN)
      "https://dev-to-uploads.s3.amazonaws.com", // Dev.to article cover images
      "https://coin-images.coingecko.com",       // Crypto coin icons (market tools)
      "https://www.google.com",                  // Company logos via favicon service (market tools)
      "https://*.gstatic.com",                   // favicon redirect target
      "https://flagcdn.com",                     // Country flags (forex/indices)
    ].join(" "),

    // Font: next/font melayani font dari /_next/static (same origin)
    "font-src 'self'",

    // Fetch / XHR: tambahkan endpoint react-github-calendar
    "connect-src 'self' https://github-contributions-api.jogruber.de",

    // Tidak ada media embed
    "media-src 'none'",

    // Tidak ada plugin (Flash, dll)
    "object-src 'none'",

    // Lindungi base tag dari inject
    "base-uri 'self'",

    // Lindungi form action dari inject
    "form-action 'self'",

    // Larang semua iframe embedding (sudah ada X-Frame-Options: DENY juga)
    "frame-ancestors 'none'",

    // Upgrade HTTP → HTTPS (skip di dev karena localhost pakai HTTP)
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ];

  return directives.join("; ");
}

export function proxy(request: NextRequest) {
  // Varian ter-encode (/api%2fnope, /api%252fnope): matcher kini
  // melepaskannya (lookahead berbatas), dan header config /api/:path*
  // tidak cocok pada path ter-encode — beri CSP ketat di sini.
  if (/^\/api%/i.test(request.nextUrl.pathname)) {
    const response = NextResponse.next();
    response.headers.set(
      "Content-Security-Policy",
      "default-src 'none'; frame-ancestors 'none'",
    );
    return response;
  }

  const barePath =
    request.nextUrl.pathname.replace(/^\/(en|id)(?=\/|$)/, "") || "/";
  const urlLocale: "en" | "id" = /^\/(id)(\/|$)/.test(request.nextUrl.pathname)
    ? "id"
    : "en";
  const needsNonce = !isStaticRoute(barePath, urlLocale);
  const nonce = needsNonce
    ? Buffer.from(crypto.randomUUID()).toString("base64")
    : undefined;
  const csp = buildCSP(nonce, hashesForRoute(urlLocale, barePath));

  // Path data/metadata (.json/.txt/.xml/.webmanifest/.map — /feed.xml,
  // /robots.txt, /sitemap.xml, /manifest.webmanifest, dan probe 404
  // berekstensi itu) tetap dilindungi CSP, tapi TIDAK melewati intl
  // middleware: route-route itu tinggal di luar [locale] dan rewrite
  // locale hanya akan membuatnya 404. Prefix /files/ diperlakukan sama:
  // berkas itu disajikan backend lewat rewrite beforeFiles, dan intl
  // yang menambahkan prefix locale akan membuatnya gagal cocok.
  if (
    request.nextUrl.pathname.startsWith("/files/") ||
    /\.(?:xml|txt|json|webmanifest|map)$/.test(request.nextUrl.pathname)
  ) {
    const response = NextResponse.next();
    // File data tidak butuh nonce/hash script — CSP statis polos cukup.
    response.headers.set("Content-Security-Policy", buildCSP(undefined, []));
    return response;
  }

  // Jalankan intl middleware untuk handle locale redirect dan cookie
  const intlResponse = intlMiddleware(request);

  // Kalau intl ingin redirect (misal / → /en), cukup tempel CSP dan return
  if (intlResponse.status >= 300 && intlResponse.status < 400) {
    intlResponse.headers.set("Content-Security-Policy", csp);
    return intlResponse;
  }

  // Untuk render normal: inject nonce ke request headers agar bisa dibaca
  // server component via headers(). Next.js otomatis pakai x-nonce untuk
  // framework scripts (hydration, __NEXT_DATA__, dll).
  const requestHeaders = new Headers(request.headers);
  // Header CSP pada REQUEST hanya untuk route nonce: Next mengekstrak
  // nonce darinya untuk framework scripts. Route statis tidak butuh —
  // carrier x-middleware-request-* yang dihasilkannya juga bocor ke
  // klien sebagai salinan CSP raksasa, jadi jangan setel sama sekali.
  if (nonce) {
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);
  }

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  // Salin headers dari intl response (locale cookie, dll) — KECUALI
  // carrier x-middleware-request-* (internal, tidak untuk klien).
  intlResponse.headers.forEach((value, key) => {
    if (!key.toLowerCase().startsWith("x-middleware-request-")) {
      response.headers.set(key, value);
    }
  });

  response.headers.set("Content-Security-Policy", csp);
  // Catatan: x-middleware-request-* (carrier nonce) tetap terlihat di
  // respons standalone — perilaku server Next, kecil (~900B) dan hanya
  // di route dinamis. Route statis tidak menyetel request CSP sama
  // sekali sehingga tidak ada carrier CSP yang bocor di sana.
  // Route statis: cache eksplisit — max-age=0 agar browser selalu
  // revalidasi (deploy baru langsung terlihat; 304 murah), s-maxage
  // besar menghemat di CDN/kache bersama.
  if (!nonce) {
    // /books mutable (now-reading.json berubah di tempat, bukan
    // halaman immutable per-slug seperti blog) — cache bersama jangan
    // sepanjang halaman statis lain; 1 jam tetap memangkas render
    // per-request tanpa menyajikan daftar basi seharian penuh.
    const cacheControl = barePath.startsWith("/books")
      ? "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400"
      : "public, max-age=0, s-maxage=31536000, stale-while-revalidate=604800";
    response.headers.set("Cache-Control", cacheControl);
  }

  return response;
}

export const config = {
  // Kecualikan HANYA ekstensi file statis biner di akhir path — sebelumnya
  // titik di mana pun (mis. /blog/foo.mdx) membebaskan path dari CSP.
  // xml/txt/json/webmanifest SENGAJA tidak dikecualikan lagi: path itu kini
  // masuk proxy dan hanya menerima header CSP (tanpa intl) — lihat proxy().
  // Lookahead api berbatas (api/ atau akhir) agar varian ter-encode
  // api%2f… tetap masuk proxy dan menerima CSP — lihat cabang /api% di proxy().
  matcher: ["/((?!api(?:/|$)|_next|_vercel|.*\\.(?:js|css|png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|otf|mp4|webm)$).*)"],
};
