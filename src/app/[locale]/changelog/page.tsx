import { MainLayout } from "@/components/layout/main-layout";
import { Badge } from "@/components/ui/badge";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return pageMetadata(locale, "/changelog", t("changelog"), locale === "id" ? "Riwayat rilis dan catatan perubahan situs ini." : "Release history and changelog of this site.");
}

type ChangeType = "feat" | "fix" | "improve" | "remove";

interface Change {
  type: ChangeType;
  text: string;
}

interface Release {
  version: string;
  date: string;
  label?: string;
  /** Label semver untuk major update, mis. "v2.0". */
  semver?: string;
  changes: Change[];
}

const TYPE_STYLE: Record<ChangeType, string> = {
  feat:    "bg-green-500/10 text-green-800 dark:text-green-400 border-green-500/20",
  fix:     "bg-red-500/10 text-red-800 dark:text-red-400 border-red-500/20",
  improve: "bg-blue-500/10 text-blue-800 dark:text-blue-400 border-blue-500/20",
  remove:  "bg-orange-500/10 text-orange-800 dark:text-orange-400 border-orange-500/20",
};

const TYPE_LABEL: Record<ChangeType, string> = {
  feat:    "feat",
  fix:     "fix",
  improve: "improve",
  remove:  "remove",
};

const RELEASES: Release[] = [
  {
    version: "2026.12",
    date: "2026-12",
    label: "Latest",
    semver: "v3.0",
    changes: [
      { type: "feat",    text: "Backend rewritten in Go (backend/) — all /api endpoints served by a stdlib-only Go service, Next.js frontend unchanged" },
      { type: "feat",    text: "New Go-only data endpoints: /api/projects and /api/certificates (previous TypeScript routes kept as rollback fallback)" },
      { type: "improve", text: "Swarm audit remediation — cache singleflight, canonical/SEO fixes, real 404s, error boundary, security & accessibility hardening" },
      { type: "fix",     text: "Book cover in Now Reading widget loads again (archive.org redirect allowed in CSP)" },
      { type: "improve", text: "Skills marquee slowed down and made keyboard-friendly (non-interactive chips + global brand-color toggle)" },
      { type: "improve", text: "Swarm audits deepened through wave 16 — 11 of 12 domains now score ≥9.5 (accessibility 10.0; frontend, testing, performance 9.8); SEO completion pending a database migration" },
      { type: "improve", text: "Skeleton loaders mirror final widget heights (±1px) — measured home CLS is now 0" },
      { type: "fix",     text: "GitHub contributions legend no longer read twice by screen readers on desktop (sr-only label on mobile only)" },
      { type: "fix",     text: "Home sections can no longer stay invisible if JavaScript fails to boot (CSS failsafe); loading screen now respects reduced-motion" },
      { type: "fix",     text: "Indonesian pages fully localized — share buttons, Related Posts heading, chart labels, view counts, and clock dates no longer leak English" },
      { type: "improve", text: "Widget numbers formatted per locale (thousands separators and decimals) across Duolingo, MonkeyType, Brilliant, and GitHub stats" },
      { type: "improve", text: "Centered page titles on Project, Blog, and Contact" },
      { type: "fix",     text: "Skip-to-content link now moves keyboard focus into main content" },
      { type: "improve", text: "Backend negative-cache extended to all widget handlers — failed upstreams are not re-polled on every request (Spotify error path 174ms → 1ms)" },
      { type: "improve", text: "Production Docker image slimmed to standalone output (942MB → 201MB) with digest-pinned bases and VCS revision in the API startup log" },
      { type: "feat",    text: "Automated test suites in CI — Vitest frontend tests and Go race tests plus Docker smoke tests" },
      { type: "fix",     text: "SEO polish — og:locale:alternate on every page, consistent EN blog canonicals and breadcrumbs, localized project OG fallbacks, English RSS channel description" },
      { type: "fix",     text: "Console errors fixed — theme init now loads as external script in head (dev hydration nonce warning resolved); contact form fields tolerate browser-extension style injection without breaking hydration" },
      { type: "fix",     text: "Skills marquee pause/resume fixed — clicking resume now takes effect instantly even while hovering or focusing the row (hover pause moved from CSS to component state)" },
      { type: "feat",    text: "Bilingual blog content — both posts now read in Indonesian at /id/blog/* (content/blog/id/, English fallback for untranslated posts, per-locale canonicals and hreflang); tech tags carry brand logos in official colors" },
      { type: "fix",     text: "Dev.to tab fixed — mock articles with dead '#' links removed; empty upstream now shows an honest empty state and failures show error + retry (TS and Go)" },
      { type: "feat",    text: "Per-article language switcher — blog posts now carry their own EN/ID switcher in the article header (untranslated locales shown disabled), independent of the global switcher" },
    ],
  },
  {
    version: "2026.09",
    date: "2026-09",
    changes: [
      { type: "feat",    text: "OpenRouter usage widget in sidebar (30-day token usage via OpenRouter Analytics API)" },
    ],
  },
  {
    version: "2026.08",
    date: "2026-08",
    changes: [
      { type: "fix",     text: "Right widget sidebar remains visible when browser vertical tabs reduce the available viewport width" },
      { type: "improve", text: "Widget sidebar now appears from the lg breakpoint with responsive width for narrower desktop layouts" },
      { type: "improve", text: "Portfolio metadata title updated to Febiyanto Rizki Qurbandi Portfolio" },
      { type: "feat",    text: "Skills section expanded — 130+ skills across 16 categories including AI Coding Tools, Networking & DNS, Self-Hosting, Browsers, and Editors" },
      { type: "feat",    text: "Click-to-toggle brand colors on skill icons in marquee" },
      { type: "feat",    text: "Show all grid displays all icons in brand colors by default" },
      { type: "feat",    text: "Theme pairing system — explicit dark/light pairs for Catppuccin, Tokyo Night, Gruvbox, and Solarized" },
      { type: "feat",    text: "Custom SVG icons for Omarchy, Hyprland, Ghostty, Kitty, Zed, Cursor, OpenCode, Pi, Claude Code, Helium Browser, shadcn/ui, and Niri" },
      { type: "feat",    text: "Pi AI harness added to /uses page with LazyPi config link" },
      { type: "improve", text: "All brand icon hex colors verified against simpleicons.org" },
      { type: "improve", text: "About section copy updated — removed location, reframed as open source enthusiast" },
      { type: "improve", text: "Hero typing roles updated — Open Source Enthusiast replaces Contributor" },
      { type: "improve", text: "Zed editor description in /uses clarifies it's an original Rust-built editor, not a VSCode fork" },
      { type: "improve", text: "Zod moved to Backend, Sentry to Monitoring, Blender to Desktop & Mobile — proper category placement" },
    ],
  },
  {
    version: "2026.05",
    date: "2026-05",
    changes: [
      { type: "feat",    text: "Terminal-style loading screen on first visit (session-based)" },
      { type: "feat",    text: "Experience section redesign — vertical timeline, pulsing dot, duration badge, collapsible highlights" },
      { type: "feat",    text: "Skills section redesign — 3-row marquee dengan brand icons + expandable category grid" },
      { type: "feat",    text: "WakaTime tracking di bash, zsh, dan Obsidian" },
      { type: "feat",    text: "WakaTime language breakdown widget di sidebar kanan (saat itu; kini di halaman utama)" },
      { type: "feat",    text: "Blog view counter per post (Supabase optional, hidden jika tidak dikonfigurasi)" },
      { type: "feat",    text: "Custom favicon — SVG monogram 'N' dengan warna Catppuccin" },
      { type: "feat",    text: "PWA icons (icon-192 + icon-512) untuk installable web app" },
      { type: "feat",    text: "SW cache version auto-bump saat build via prebuild script" },
      { type: "feat",    text: "Now Reading widget terhubung ke /api/now-reading — update buku cukup edit now-reading.json" },
      { type: "feat",    text: "Blog listing page metadata (title, description, OG image)" },
      { type: "feat",    text: "PWA service worker — offline support untuk halaman & aset yang sudah dikunjungi" },
      { type: "feat",    text: "404 page bilingual — EN/ID otomatis berdasarkan locale URL" },
      { type: "feat",    text: "Related posts di akhir setiap blog post berdasarkan tag" },
      { type: "feat",    text: "Uses page locale-aware metadata (EN/ID)" },
      { type: "feat",    text: "Facebook link di hero social links" },
      { type: "feat",    text: "Mobile avatar dengan animated gradient ring di hero section" },
      { type: "feat",    text: "Command palette: blog search, theme toggle, Uses page shortcut" },
      { type: "improve", text: "Lazy load SkillsSection — react-icons bundle di-defer untuk performa LCP lebih baik" },
      { type: "improve", text: "Icon dekoratif di skills section diberi aria-hidden untuk accessibility" },
      { type: "improve", text: "Social links diekstrak ke shared constant — tidak ada duplikasi kode" },
      { type: "improve", text: "Dark mode toggle tidak animasi saat pindah halaman" },
      { type: "improve", text: "Light mode — contrast dikurangi agar lebih nyaman di mata" },
      { type: "improve", text: "Certificate icons Frontend Masters & Dicoding Indonesia" },
      { type: "fix",     text: "Production domain diupdate ke nateeki.dev di semua metadata, sitemap, dan RSS" },
      { type: "remove",  text: "Dead code local-post-list.tsx dihapus" },
    ],
  },
  {
    version: "2026.04",
    date: "2026-04",
    changes: [
      { type: "feat",    text: "Clock widget (Jakarta GMT+7) di widget sidebar" },
      { type: "feat",    text: "Blog MDX dengan syntax highlighting Catppuccin" },
      { type: "feat",    text: "Copy button on code blocks di blog post" },
      { type: "feat",    text: "Reading progress bar di blog post" },
      { type: "feat",    text: "RSS feed di /feed.xml" },
      { type: "feat",    text: "Scroll progress indicator di top of page" },
      { type: "feat",    text: "Back-to-top floating button" },
      { type: "feat",    text: "Per-post OG image dari MDX frontmatter" },
      { type: "feat",    text: "Web app manifest (PWA-ready)" },
      { type: "feat",    text: "Command palette (Ctrl+K) dengan real data projects & certificates" },
      { type: "feat",    text: "Now Reading widget di sidebar kanan" },
      { type: "feat",    text: "Contact form via Web3Forms" },
      { type: "feat",    text: "OG image per halaman (project, blog, certificates, contact)" },
      { type: "feat",    text: "JSON-LD structured data (Person + WebSite schema)" },
      { type: "feat",    text: "Sitemap.xml + robots.txt otomatis" },
      { type: "improve", text: "Rate limiting di API contact (3 req / 15 menit)" },
      { type: "improve", text: "Canonical URL + hreflang alternates di setiap halaman" },
      { type: "improve", text: "Project card hover shadow + lift effect" },
      { type: "improve", text: "Skeleton loaders konsisten di semua widget" },
      { type: "improve", text: "Page transitions staggered fade per section" },
    ],
  },
  {
    version: "2026.03",
    date: "2026-03",
    changes: [
      { type: "feat",    text: "Project detail page /project/[slug]" },
      { type: "feat",    text: "Certificates page dengan real data (20+ sertifikat)" },
      { type: "feat",    text: "Bilingual support EN + ID via next-intl v4" },
      { type: "feat",    text: "Vim-style j/k keyboard scrolling global" },
      { type: "improve", text: "Light mode palette darkened (Catppuccin Latte)" },
      { type: "improve", text: "Dark mode sebagai default untuk semua visitor" },
      { type: "fix",     text: "Brand icons (GitHub, Instagram, Twitter) — migrated from lucide ke inline SVG" },
    ],
  },
  {
    version: "2026.02",
    date: "2026-02",
    changes: [
      { type: "feat",    text: "Widget sidebar: Weather, Spotify, Duolingo, WakaTime, MonkeyType (Duolingo, WakaTime, MonkeyType kemudian pindah ke halaman utama)" },
      { type: "feat",    text: "GitHub projects API integration" },
      { type: "feat",    text: "3-column layout (nav | content | widgets)" },
      { type: "improve", text: "Tailwind v4 CSS-first config + OKLCH color system" },
    ],
  },
  {
    version: "2026.01",
    date: "2026-01",
    semver: "v2.0",
    changes: [
      { type: "feat",    text: "Portfolio v2 — rebuild dari nol dengan Next.js 16 App Router" },
      { type: "feat",    text: "Catppuccin Mocha (dark) + Latte (light) theme" },
      { type: "feat",    text: "Turbopack dev server" },
      { type: "remove",  text: "Portfolio v1 deprecated" },
    ],
  },
];

export default async function ChangelogPage({ params }: Props) {
  const { locale } = await params;

  return (
    <MainLayout>
      <div className="flex flex-col gap-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">Changelog</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {locale === "id"
              ? "Riwayat perubahan dan update portfolio ini — dikelompokkan per bulan (CalVer)"
              : "History of changes and updates to this portfolio — grouped by month (CalVer)"}
          </p>
        </div>

        <div className="relative flex flex-col gap-0">
          {/* Timeline line */}
          <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border" />

          {RELEASES.map((release) => (
            <div key={release.version} className="relative flex gap-5 pb-8 last:pb-0">
              {/* Dot */}
              <div className="relative z-10 mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-primary bg-background" />

              <div className="flex flex-col gap-3 flex-1 min-w-0">
                {/* Header */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-foreground text-base">{release.version}</span>
                  {release.semver && (
                    <span className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {release.semver}
                    </span>
                  )}
                  {release.label && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary border border-primary/20 [filter:brightness(0.82)] dark:[filter:none]">
                      {release.label === "Latest" && locale === "id" ? "Terbaru" : release.label}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground ml-auto">{new Date(release.date + "-01").toLocaleDateString(locale === "id" ? "id-ID" : "en-US", { month: "short", year: "numeric" })}</span>
                </div>

                {/* Changes */}
                <div className="flex flex-col gap-2">
                  {release.changes.map((change, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className={`mt-0.5 rounded border px-1.5 py-0.5 text-[10px] font-semibold shrink-0 ${TYPE_STYLE[change.type]}`}>
                        {TYPE_LABEL[change.type]}
                      </span>
                      <span className="text-sm text-muted-foreground leading-relaxed">{change.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </MainLayout>
  );
}
