import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // HSTS: paksa HTTPS selama 1 tahun, termasuk subdomain
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

// Backend Go (folder backend/). Bila BACKEND_API_URL di-set, request /api/*
// di-rewrite ke service Go SEBELUM file system route Next dicek, sehingga
// browser tetap memanggil path yang sama persis (same-origin, tanpa CORS).
// Tanpa env ini, route lama di src/app/api/** yang melayani (rollback:
// kosongkan env lalu REBUILD web — rewrite dibake saat build).
// Catatan: /api/og SENGAJA tidak di-rewrite — itu render gambar edge
// (next/og) yang merupakan bagian frontend, bukan logika backend.
const backendApiUrl = process.env.BACKEND_API_URL?.replace(/\/+$/, "");
const backendPaths = [
  "/api/health",
  "/api/brilliant",
  "/api/contact",
  "/api/devto",
  "/api/duolingo",
  "/api/github",
  "/api/medium",
  "/api/monkeytype",
  "/api/now-reading",
  "/api/posts",
  "/api/profile",
  "/api/projects",
  "/api/projects/:slug",
  "/api/certificates",
  "/api/router-usage",
  "/api/spotify",
  "/api/wakatime",
  "/api/weather",
  "/api/views/:slug",
  "/api/market/us",
  "/api/market/id",
  "/api/market/global",
  "/api/market/rates",
  "/api/market/forex",
  "/api/market/commodities",
  "/api/market/crypto",
  "/api/market/etf",
  // Berkas statis (sertifikat/gambar) dari backend Go: /files/certificates/*
  // dan /files/projects/* — pola destination yang sama dengan /api di bawah.
  "/files/:path*",
];

const nextConfig: NextConfig = {
  // Output mandiri (server.js + node_modules hasil tracing) — image Docker
  // jauh lebih kecil dan hanya menyalin yang benar-benar dibutuhkan runtime.
  output: "standalone",
  poweredByHeader: false,
  experimental: {
    // 404 global di-bypass dari layout: struktur kita memakai segment
    // dinamis tingkat atas ([locale]) sebagai pemilik <html>/<body>,
    // kasus yang memang disebut dokumen global-not-found.
    globalNotFound: true,
    // unauthorized() dari next/navigation hanya boleh dipakai bila flag
    // ini aktif — tanpa itu panggilan unauthorized() melempar error
    // eksperimental dan jatuh ke boundary 500, bukan halaman 401.
    authInterrupts: true,
    // SRI: hash build-time untuk script/style — CSP statis tanpa nonce
    // pada route statis (lihat proxy.ts untuk route dinamis ber-nonce).
    sri: {
      algorithm: "sha256",
    },
    optimizePackageImports: ["lucide-react", "react-icons", "recharts"],
  },
  async rewrites() {
    if (!backendApiUrl) return { beforeFiles: [] };
    return {
      beforeFiles: backendPaths.map((source) => ({
        source,
        destination: `${backendApiUrl}${source}`,
      })),
    };
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      {
        // 404 HTML Next untuk /api tak dikenal tidak melewati proxy
        // (matcher mengecualikan api) — beri CSP ketat khusus /api.
        source: "/api/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'none'; frame-ancestors 'none'",
          },
        ],
      },
    ];
  },
  images: {
    // AVIF lebih kecil dari WebP untuk foto/thumbnail besar; tanpa ini
    // optimizer hanya menghasilkan WebP (default Next).
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { hostname: "avatars.githubusercontent.com" },
      { hostname: "res.cloudinary.com" },
      { hostname: "images.unsplash.com" },
      { hostname: "image.thum.io" },
      { hostname: "opengraph.githubassets.com" },
      { hostname: "i.scdn.co" },
      { hostname: "mosaic.scdn.co" },
      { hostname: "**.medium.com" },                 // Medium article covers
      { hostname: "**.dev.to" },                      // Dev.to article covers (CDN)
      { hostname: "dev-to-uploads.s3.amazonaws.com" }, // Dev.to article covers (S3)
      { hostname: "coin-images.coingecko.com" },       // Crypto coin icons (market tools)
      { hostname: "flagcdn.com" },                      // Country flags (forex/indices)
    ],
  },
};

export default withNextIntl(nextConfig);
