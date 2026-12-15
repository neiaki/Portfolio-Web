import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

function buildCSP(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";

  const directives = [
    // Fallback: tolak semua yang tidak tercakup direktif lain
    "default-src 'self'",

    // Scripts: hanya self + nonce'd scripts.
    // 'strict-dynamic' → script yang dimuat oleh nonce'd script (Next.js chunks) juga dipercaya
    // 'unsafe-eval' hanya di dev — React butuh eval() untuk debug/callstack reconstruction
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,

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

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCSP(nonce);

  // Path data/metadata (.json/.txt/.xml/.webmanifest/.map — /feed.xml,
  // /robots.txt, /sitemap.xml, /manifest.webmanifest, dan probe 404
  // berekstensi itu) tetap dilindungi CSP, tapi TIDAK melewati intl
  // middleware: route-route itu tinggal di luar [locale] dan rewrite
  // locale hanya akan membuatnya 404.
  if (/\.(?:xml|txt|json|webmanifest|map)$/.test(request.nextUrl.pathname)) {
    const response = NextResponse.next();
    response.headers.set("Content-Security-Policy", csp);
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
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  // Salin headers dari intl response (locale cookie, dll)
  intlResponse.headers.forEach((value, key) => {
    response.headers.set(key, value);
  });

  response.headers.set("Content-Security-Policy", csp);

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
