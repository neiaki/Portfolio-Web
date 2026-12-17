import { MainLayout } from "@/components/layout/main-layout";
import { Badge } from "@/components/ui/badge";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";


// Route statis penuh: HTML prerender + hash CSP (proxy.ts) agar cacheable.
export const dynamic = "force-static";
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
  /** Terjemahan Indonesia dari text (render di /id). */
  textId?: string;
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
      { type: "improve", text: "Weather and OpenRouter Usage widgets now animate their numbers only on first site load — navigation and tab switches no longer replay them, and the humidity bar was replaced with a droplet meter", textId: "Widget Weather dan OpenRouter Usage kini menganimasikan angkanya hanya pada pemuatan pertama situs — navigasi dan pergantian tab tidak lagi mengulanginya, dan bar kelembaban diganti meter tetesan" },
      { type: "fix", text: "Skills marquee rows no longer stay paused after a pointer click — pointer-triggered focus is released while keyboard focus behavior is preserved, and hidden pause buttons no longer block right-edge chips", textId: "Baris marquee Skills tidak lagi macet berhenti sesudah klik pointer — fokus dari klik pointer dilepas sedangkan perilaku fokus keyboard dipertahankan, dan tombol pause yang tak terlihat tidak lagi menghalangi chip di tepi kanan" },
      { type: "feat", text: "Skills chips are clickable again — clicking any visible chip, in either marquee copy or the expanded grid, toggles only that skill's brand color (the global Brand colors toggle still colors everything at once)", textId: "Chip Skills bisa diklik lagi — mengklik chip mana pun yang terlihat, pada salah satu salinan marquee atau grid yang diperluas, menoggle hanya warna brand skill itu (toggle global Brand colors tetap mewarnakan semuanya sekaligus)" },
      { type: "feat", text: "Printable bilingual CV and Portfolio pages at /cv and /portfolio — home View CV and View Portfolio buttons now point there", textId: "Halaman CV dan Portfolio bilingual yang bisa dicetak ke PDF di /cv dan /portfolio — tombol View CV dan View Portfolio di beranda kini menunjuk ke halaman itu" },
      { type: "feat", text: "Book catalog at /books with Now Reading, On Hold (with stopping chapter), and Finished sections; covers link to per-locale Wikipedia articles with fallback to the other locale, Atomic Habits recorded finished September 2021; Books is also in the command palette (shortcut 7) just above Changelog", textId: "Katalog buku /books dengan seksi Now Reading, On Hold (dengan bab berhenti), dan Finished; sampul buku menaut ke artikel Wikipedia sesuai locale dengan fallback ke locale lain, Atomic Habits tercatat selesai September 2021; Books juga ada di command palette (shortcut 7) tepat di atas Changelog" },
      { type: "fix", text: "Custom error pages now actually render — global 404 (global-not-found) for all unmatched paths and missing slugs, plus a bilingual 401 Unauthorized page", textId: "Halaman error kustom kini benar-benar tampil — 404 global (global-not-found) untuk semua jalur tak cocok dan slug tidak ada, ditambah halaman 401 Unauthorized bilingual" },
      { type: "fix", text: "Privacy policy corrected to actual practice — blog view counter is per browser session via sessionStorage (not per IP), language lives in a functional cookie, and OpenLibrary added as a book-cover source", textId: "Kebijakan privasi dikoreksi terhadap praktik aktual — penghitung view blog per sesi browser lewat sessionStorage bukan per IP, bahasa pada cookie fungsional, dan OpenLibrary ditambahkan sebagai sumber sampul buku" },
      { type: "feat", text: "Official Simple Icons logos and colors for the entire tech stack on /project cards and detail badges, with brand colors muted by a mix toward currentColor so they stay readable and not garish on the cards", textId: "Logo dan warna resmi Simple Icons untuk seluruh tech stack pada kartu proyek /project dan badge detailnya, dengan warna brand yang diredam oleh campuran ke currentColor supaya tetap terbaca dan tidak mencolok pada kartu" },
      { type: "feat", text: "Backend rewritten in Go (backend/) — all /api endpoints served by a stdlib-only Go service, Next.js frontend unchanged", textId: "Backend ditulis ulang dalam Go (backend/) — semua endpoint /api dilayani layanan Go stdlib-only, frontend Next.js tidak berubah" },
      { type: "feat", text: "New Go-only data endpoints: /api/projects and /api/certificates (previous TypeScript routes kept as rollback fallback)", textId: "Endpoint data khusus Go baru: /api/projects dan /api/certificates (route TypeScript lama dipertahankan sebagai fallback rollback)" },
      { type: "improve", text: "Swarm audit remediation — cache singleflight, canonical/SEO fixes, real 404s, error boundary, security & accessibility hardening", textId: "Remediasi audit swarm — cache singleflight, perbaikan canonical/SEO, 404 asli, error boundary, pengerasan keamanan & aksesibilitas" },
      { type: "fix", text: "Book cover in Now Reading widget loads again (archive.org redirect allowed in CSP)", textId: "Sampul buku di widget Now Reading bisa dimuat lagi (redirect archive.org diizinkan di CSP)" },
      { type: "improve", text: "Skills marquee slowed down and made keyboard-friendly (non-interactive chips + global brand-color toggle)", textId: "Marquee skills diperlambat dan dibuat ramah keyboard (chip non-interaktif + toggle warna brand global)" },
      { type: "improve", text: "Swarm audits deepened through wave 16 — 11 of 12 domains now score ≥9.5 (accessibility 10.0; frontend, testing, performance 9.8); SEO completion pending a database migration", textId: "Audit swarm diperdalam sampai wave 16 — 11 dari 12 domain kini skor ≥9,5 (aksesibilitas 10,0; frontend, testing, performa 9,8); penyelesaian SEO menunggu satu migration database" },
      { type: "improve", text: "Skeleton loaders mirror final widget heights (±1px) — measured home CLS is now 0", textId: "Skeleton loader mencerminkan tinggi akhir widget (±1px) — CLS halaman utama terukur kini 0" },
      { type: "fix", text: "GitHub contributions legend no longer read twice by screen readers on desktop (sr-only label on mobile only)", textId: "Legenda kontribusi GitHub tidak lagi dibaca dua kali screen reader di desktop (label sr-only hanya di mobile)" },
      { type: "fix", text: "Home sections can no longer stay invisible if JavaScript fails to boot (CSS failsafe); loading screen now respects reduced-motion", textId: "Section halaman utama tidak lagi bisa tak terlihat bila JavaScript gagal boot (failsafe CSS); loading screen kini menghormati reduced-motion" },
      { type: "fix", text: "Indonesian pages fully localized — share buttons, Related Posts heading, chart labels, view counts, and clock dates no longer leak English", textId: "Halaman Indonesia tuntas terlokalisasi — tombol share, heading Related Posts, label chart, jumlah view, dan tanggal jam tidak lagi membocorkan bahasa Inggris" },
      { type: "improve", text: "Widget numbers formatted per locale (thousands separators and decimals) across Duolingo, MonkeyType, Brilliant, and GitHub stats", textId: "Angka widget diformat per locale (pemisah ribuan dan desimal) di Duolingo, MonkeyType, Brilliant, dan statistik GitHub" },
      { type: "improve", text: "Centered page titles on Project, Blog, and Contact", textId: "Judul halaman rata tengah di Project, Blog, dan Contact" },
      { type: "fix", text: "Skip-to-content link now moves keyboard focus into main content", textId: "Tautan skip-to-content kini memindahkan fokus keyboard ke konten utama" },
      { type: "improve", text: "Backend negative-cache extended to all widget handlers — failed upstreams are not re-polled on every request (Spotify error path 174ms → 1ms)", textId: "Neg-cache backend diperluas ke semua handler widget — upstream gagal tidak lagi di-poll ulang tiap request (jalur error Spotify 174ms → 1ms)" },
      { type: "improve", text: "Production Docker image slimmed to standalone output (942MB → 201MB) with digest-pinned bases and VCS revision in the API startup log", textId: "Image Docker produksi dipangkas ke output standalone (942MB → 201MB) dengan base ter-pin digest dan revisi VCS di log startup API" },
      { type: "feat", text: "Automated test suites in CI — Vitest frontend tests and Go race tests plus Docker smoke tests", textId: "Suite test otomatis di CI — test frontend Vitest dan test race Go plus smoke test Docker" },
      { type: "fix", text: "SEO polish — og:locale:alternate on every page, consistent EN blog canonicals and breadcrumbs, localized project OG fallbacks, English RSS channel description", textId: "Polish SEO — og:locale:alternate di semua halaman, canonical & breadcrumb blog EN konsisten, fallback OG proyek terlokalisasi, deskripsi channel RSS Inggris" },
      { type: "fix", text: "Console errors fixed — theme init now loads as external script in head (dev hydration nonce warning resolved); contact form fields tolerate browser-extension style injection without breaking hydration", textId: "Error console diperbaiki — inisialisasi tema kini script eksternal di head (warning nonce hidrasi dev teratasi); field form kontak toleran terhadap injeksi style extension browser tanpa merusak hidrasi" },
      { type: "fix", text: "Skills marquee pause/resume fixed — clicking resume now takes effect instantly even while hovering or focusing the row (hover pause moved from CSS to component state)", textId: "Pause/resume marquee skills diperbaiki — klik resume kini instan walau baris masih di-hover/difokus (pause hover dipindah dari CSS ke state komponen)" },
      { type: "feat", text: "Bilingual blog content — both posts now read in Indonesian at /id/blog/* (content/blog/id/, English fallback for untranslated posts, per-locale canonicals and hreflang); tech tags carry brand logos in official colors", textId: "Konten blog dua bahasa — kedua post kini bisa dibaca dalam Bahasa Indonesia di /id/blog/* (content/blog/id/, fallback Inggris untuk post belum diterjemahkan, canonical & hreflang per-locale); chip tag membawa logo brand warna official" },
      { type: "fix", text: "Dev.to tab fixed — mock articles with dead '#' links removed; empty upstream now shows an honest empty state and failures show error + retry (TS and Go)", textId: "Tab Dev.to diperbaiki — artikel mock dengan tautan mati '#' dibuang; upstream kosong kini menampilkan keadaan kosong yang jujur dan kegagalan menampilkan error + retry (TS dan Go)" },
      { type: "feat", text: "Per-article language switcher — blog posts now carry their own EN/ID switcher in the article header (untranslated locales shown disabled), independent of the global switcher", textId: "Switcher bahasa per artikel — post blog kini membawa switcher EN/ID sendiri di header artikel (locale belum diterjemahkan tampil disabled), independen dari switcher global" },
      { type: "fix",    text: "Dev.to tab placeholder articles restored at owner request — dummy cards link to dev.to until a real username with posts is configured", textId: "Artikel placeholder tab Dev.to dikembalikan atas permintaan pemilik — kartu dummy menaut ke dev.to sampai username asli berartikel dikonfigurasi" },
      { type: "improve", text: "Blog bundle slimmed — framer-motion no longer ships twice on /blog (loading screen and page transition deframed to plain CSS)", textId: "Bundle blog dipangkas — framer-motion kini tidak lagi terunduh dua kali di /blog (loading screen dan page transition di-deframe ke CSS polos)" },
      { type: "fix", text: "Accessibility AA fixes — global language switcher links now meet the 24px minimum target, focus rings at full strength in light themes, muted-text contrast margin raised (light themes + Nord), mobile theme toggle is a proper switch", textId: "Perbaikan aksesibilitas AA — tautan switcher bahasa global kini memenuhi target minimum 24px, ring fokus kekuatan penuh di tema terang, margin kontras teks muted dinaikkan (tema terang + Nord), toggle tema mobile kini switch yang benar" },
      { type: "fix", text: "Backend honesty — market endpoints negative-cache total upstream failure; Spotify/Views failures now flag reason/error instead of masquerading as unconfigured; channel-less Medium feeds return 502 on Go like TypeScript", textId: "Kejujuran backend — endpoint market meng-neg-cache kegagalan total upstream; kegagalan Spotify/Views kini menandai reason/error bukan menyamar sebagai belum terkonfigurasi; feed Medium tanpa channel kini 502 di Go seperti di TypeScript" },
      { type: "improve", text: "Deployment hardening — web service starts even when the Go API is down (rollback-safe depends_on), healthchecks follow API_PORT, CI actions pinned by SHA, service-worker cache version fails the build instead of serving stale assets", textId: "Pengerasan deployment — service web tetap bisa start walau API Go mati (depends_on aman-rollback), healthcheck mengikuti API_PORT, action CI di-pin per SHA, versi cache service worker menggagalkan build daripada menyajikan aset basi" },
      { type: "fix", text: "Command palette theme shortcut (/) now actually lands filtered on themes (search is controlled state, not DOM mutation cmdk ignores)", textId: "Shortcut tema command palette (/) kini benar-benar mendarat terfilter di tema (search adalah state terkontrol, bukan mutasi DOM yang diabaikan cmdk)" },
      { type: "improve", text: "Command palette lazy-loads after hydration (~36KB less initial JS on every page) and CI now fails on duplicated bundle chunks; locale cookie is Secure in production", textId: "Command palette dimuat malas setelah hidrasi (JS awal berkurang ~36KB di semua halaman) dan CI kini menggagalkan build bila chunk bundle terduplikasi; cookie locale berflag Secure di production" },
      { type: "improve", text: "Bitcoin and USDC logos in the crypto tables now carry their brand colors — Bitcoin glyph in signature orange (#F7931A) and the dollar logo in dollar green — in rows, tab cards, and section headers", textId: "Logo Bitcoin dan USDC di tabel crypto kini memakai warna brand-nya — glyph Bitcoin oranye khas (#F7931A) dan logo dolar hijau dolar — di baris, kartu tab, dan header section" },
      { type: "improve", text: "Loading states completed — Spotify, Now Reading, and OpenRouter widgets now show height-matched skeletons instead of popping in; deferred home sections mount staggered on idle so scrolling stays smooth; sidebar links show a pending dot while a navigation is in flight", textId: "Keadaan loading dilengkapi — widget Spotify, Now Reading, dan OpenRouter kini menampilkan skeleton setinggi konten final alih-alih muncul mendadak; section beranda tertunda terpasang bertahap saat idle agar scroll tetap mulus; tautan sidebar menampilkan titik pending selama navigasi berlangsung" },
      { type: "improve", text: "Article language switcher now changes only the article text — the sidebar, navigation, and rest of the UI stay in your interface language (other-language content lives at a /blog/<slug>/id style suffix URL)", textId: "Switcher bahasa artikel kini hanya mengganti isi artikel — sidebar, navigasi, dan UI lainnya tetap dalam bahasa antarmuka Anda (konten bahasa lain tinggal di URL bersufiks /blog/<slug>/id)" },
      { type: "improve", text: "Skills: Debian, Fedora, and Ubuntu added to Systems & Shell in their brand colors (21 items)", textId: "Skills: Debian, Fedora, dan Ubuntu ditambahkan ke Systems & Shell dengan warna brand masing-masing (21 item)" },
      { type: "improve", text: "AI Coding Tools: Claude Code removed; OMP, Grok, Herdr, Hermes Agent, OpenClaw, DeepSeek, Kimi, and GLM added (14 items)", textId: "AI Coding Tools: Claude Code dihapus; OMP, Grok, Herdr, Hermes Agent, OpenClaw, DeepSeek, Kimi, dan GLM ditambahkan (14 item)" },
      { type: "improve", text: "Editors: VS Code added in brand blue; Zed logo corrected to the official Zed Industries mark", textId: "Editors: VS Code ditambahkan dengan biru brand; logo Zed diperbaiki ke marka resmi Zed Industries" },
      { type: "fix", text: "Skills audit corrections — wrong-product icons replaced (Zustand bear, REST arrows, Niri/Kitty/Kimi/DeepSeek official marks, Hermes caduceus), ~20 brand hexes corrected to official values, near-black logos switched to theme-adaptive currentColor, CSS3→CSS and Framer Motion→Framer renamed to match their marks", textId: "Koreksi audit skills — ikon produk yang salah diganti (beruang Zustand, panah REST, marka resmi Niri/Kitty/Kimi/DeepSeek, caduceus Hermes), ±20 hex brand dikoreksi ke nilai resmi, logo nyaris hitam dialihkan ke currentColor adaptif-tema, CSS3→CSS dan Framer Motion→Framer disesuaikan dengan markanya" },
      { type: "fix", text: "Skills logos verified against official upstream assets — outdated simple-icons shapes updated (Docker, Git, Apache, Netlify, Express, Python, Vite, Vitest, pnpm, AWS, Cursor), GLM/Grok/OpenClaw presentation fixed (white GLM bars, Grok evenodd tile, OpenClaw eyes), Figma now multicolor, hexes aligned to current brand data", textId: "Logo skills diverifikasi terhadap aset resmi upstream — bentuk simple-icons usang diperbarui (Docker, Git, Apache, Netlify, Express, Python, Vite, Vitest, pnpm, AWS, Cursor), presentasi GLM/Grok/OpenClaw diperbaiki (bar putih GLM, tile Grok evenodd, mata OpenClaw), Figma kini multicolor, hex diselaraskan ke data brand terkini" },
      { type: "fix", text: "Removed the phantom empty Courses slot on the home page that left a long blank gap before the Education section", textId: "Slot Courses kosong yang menyisakan gap panjang sebelum section Education dihapus dari halaman utama" },
      { type: "fix", text: "Skills logos re-audited against official brand assets — outdated simple-icons shapes replaced (Docker, Git, Apache, Netlify, Express, Python, Vite, Vitest, pnpm, AWS), remaining hand-drawn glyphs redrawn from official sources (Niri, Kitty, VS Code ribbon, Grok tile, shadcn strokes), and brand hexes corrected across ~25 entries", textId: "Logo skills diaudit ulang terhadap aset brand resmi — bentuk simple-icons usang diganti (Docker, Git, Apache, Netlify, Express, Python, Vite, Vitest, pnpm, AWS), glyph gambar tangan yang tersisa digambar ulang dari sumber resmi (Niri, Kitty, pita VS Code, tile Grok, goresan shadcn), dan ±25 hex brand dikoreksi" },
      { type: "fix", text: "Hero entrance animation now plays as the loading screen fades (gated on loader exit) instead of finishing behind it; experience highlights expand/collapse with real height animation; theme switching fades briefly instead of cutting", textId: "Animasi masuk hero kini bermain saat loading screen memudar (digerbang pada keluarnya loader) alih-alih selesai tak terlihat di belakangnya; highlight pengalaman mengembang/menyusut dengan animasi tinggi nyata; pergantian tema memudar singkat alih-alih terpotong" },
      { type: "improve", text: "Static pages (home, blog, tools, contact, and more) are now prerendered and cacheable — repeat visits serve HTML from cache instead of re-rendering, under a hash-based CSP with build-time SRI. Data-driven project/certificate pages keep per-request nonces", textId: "Halaman statis (beranda, blog, tools, kontak, dan lainnya) kini di-prerender dan bisa di-cache — kunjungan berikut menyajikan HTML dari cache tanpa render ulang, dalam CSP berbasis hash dengan SRI build-time. Halaman data project/certificate tetap memakai nonce per-request" },
    ],
  },
  {
    version: "2026.09",
    date: "2026-09",
    changes: [
      { type: "feat", text: "OpenRouter usage widget in sidebar (30-day token usage via OpenRouter Analytics API)", textId: "Widget penggunaan OpenRouter di sidebar (token 30 hari via OpenRouter Analytics API)" },
    ],
  },
  {
    version: "2026.08",
    date: "2026-08",
    changes: [
      { type: "fix", text: "Right widget sidebar remains visible when browser vertical tabs reduce the available viewport width", textId: "Sidebar widget kanan tetap terlihat saat tab vertikal browser mengurangi lebar viewport" },
      { type: "improve", text: "Widget sidebar now appears from the lg breakpoint with responsive width for narrower desktop layouts", textId: "Sidebar widget kini muncul mulai breakpoint lg dengan lebar responsif untuk layout desktop yang lebih sempit" },
      { type: "improve", text: "Portfolio metadata title updated to Febiyanto Rizki Qurbandi Portfolio", textId: "Judul metadata portofolio diperbarui menjadi Febiyanto Rizki Qurbandi Portfolio" },
      { type: "feat", text: "Skills section expanded — 130+ skills across 16 categories including AI Coding Tools, Networking & DNS, Self-Hosting, Browsers, and Editors", textId: "Section skills diperluas — 130+ skills di 16 kategori termasuk AI Coding Tools, Networking & DNS, Self-Hosting, Browser, dan Editor" },
      { type: "feat", text: "Click-to-toggle brand colors on skill icons in marquee", textId: "Klik-untuk-toggle warna brand pada ikon skills di marquee" },
      { type: "feat", text: "Show all grid displays all icons in brand colors by default", textId: "Grid Show all menampilkan semua ikon dalam warna brand secara default" },
      { type: "feat", text: "Theme pairing system — explicit dark/light pairs for Catppuccin, Tokyo Night, Gruvbox, and Solarized", textId: "Sistem pairing tema — pasangan dark/light eksplisit untuk Catppuccin, Tokyo Night, Gruvbox, dan Solarized" },
      { type: "feat", text: "Custom SVG icons for Omarchy, Hyprland, Ghostty, Kitty, Zed, Cursor, OpenCode, Pi, Claude Code, Helium Browser, shadcn/ui, and Niri", textId: "Ikon SVG kustom untuk Omarchy, Hyprland, Ghostty, Kitty, Zed, Cursor, OpenCode, Pi, Claude Code, Helium Browser, shadcn/ui, dan Niri" },
      { type: "feat", text: "Pi AI harness added to /uses page with LazyPi config link", textId: "Harness AI Pi ditambahkan ke halaman /uses dengan tautan konfigurasi LazyPi" },
      { type: "improve", text: "All brand icon hex colors verified against simpleicons.org", textId: "Semua warna hex ikon brand terverifikasi terhadap simpleicons.org" },
      { type: "improve", text: "About section copy updated — removed location, reframed as open source enthusiast", textId: "Copy section About diperbarui — lokasi dihapus, dibingkai ulang sebagai penggemar open source" },
      { type: "improve", text: "Hero typing roles updated — Open Source Enthusiast replaces Contributor", textId: "Peran typing hero diperbarui — Open Source Enthusiast menggantikan Contributor" },
      { type: "improve", text: "Zed editor description in /uses clarifies it's an original Rust-built editor, not a VSCode fork", textId: "Deskripsi editor Zed di /uses menjelaskan ini editor asli berbasis Rust, bukan fork VSCode" },
      { type: "improve", text: "Zod moved to Backend, Sentry to Monitoring, Blender to Desktop & Mobile — proper category placement", textId: "Zod dipindah ke Backend, Sentry ke Monitoring, Blender ke Desktop & Mobile — penempatan kategori yang tepat" },
    ],
  },
  {
    version: "2026.07",
    date: "2026-07",
    changes: [
      { type: "feat",    text: "Docker & Coolify deploy setup — web + Go api services with compose configuration and a complete deployment env reference", textId: "Setup deploy Docker & Coolify — layanan web + api Go dengan konfigurasi compose dan referensi env deploy lengkap" },
      { type: "feat",    text: "Multi-theme picker — 14 themes via Ctrl+K command palette and `/` shortcut", textId: "Pemilih multi-tema — 14 tema via command palette Ctrl+K dan shortcut `/`" },
      { type: "feat",    text: "Brilliant widget — learning streak, XP progress, and course completion in the sidebar", textId: "Widget Brilliant — streak belajar, progres XP, dan penyelesaian kursus di sidebar" },
      { type: "feat",    text: "Interactive skills marquee with pause controls and brand-color toggle", textId: "Marquee skills interaktif dengan kontrol pause dan toggle warna brand" },
      { type: "feat",    text: "ETF Top 10 issuer logos with categories and AUM", textId: "Logo issuer ETF Top 10 dengan kategori & AUM" },
      { type: "fix",     text: "Hardened contact API validation and production security headers", textId: "Validasi API kontak dan header keamanan produksi diperkeras" },
      { type: "fix",     text: "Contact email updated to Proton Mail; Medium feed cache shortened to 5 minutes", textId: "Email kontak diperbarui ke Proton Mail; cache feed Medium dipersingkat menjadi 5 menit" },
      { type: "improve", text: "Open-to-work badge toggle and hardened service-worker cache handling", textId: "Toggle badge open-to-work dan penanganan cache service worker yang diperkeras" },
    ],
  },
  {
    version: "2026.05",
    date: "2026-05",
    changes: [
      { type: "feat", text: "Terminal-style loading screen on first visit (session-based)", textId: "Loading screen gaya terminal pada kunjungan pertama (berbasis sesi)" },
      { type: "feat", text: "Experience section redesign — vertical timeline, pulsing dot, duration badge, collapsible highlights", textId: "Desain ulang section Experience — timeline vertikal, dot berdenyut, badge durasi, highlights bisa dilipat" },
      { type: "feat", text: "Skills section redesign — 3-row marquee with brand icons + expandable category grid", textId: "Desain ulang section Skills — marquee 3 baris dengan ikon brand + grid kategori yang bisa diperluas" },
      { type: "feat", text: "WakaTime tracking in bash, zsh, and Obsidian", textId: "Pelacakan WakaTime di bash, zsh, dan Obsidian" },
      { type: "feat", text: "WakaTime language breakdown widget in the right sidebar (at the time; now on the home page)", textId: "Widget breakdown bahasa WakaTime di sidebar kanan (saat itu; kini di halaman utama)" },
      { type: "feat", text: "Blog view counter per post (optional Supabase, hidden when not configured)", textId: "Penghitung view blog per post (Supabase opsional, tersembunyi bila tidak dikonfigurasi)" },
      { type: "feat", text: "Custom favicon — SVG 'N' monogram in Catppuccin colors", textId: "Favicon kustom — monogram SVG 'N' dengan warna Catppuccin" },
      { type: "feat", text: "PWA icons (icon-192 + icon-512) for the installable web app", textId: "Ikon PWA (icon-192 + icon-512) untuk web app yang bisa di-install" },
      { type: "feat", text: "SW cache version auto-bumped at build time via the prebuild script", textId: "Versi cache SW auto-bump saat build via script prebuild" },
      { type: "feat", text: "Now Reading widget connected to /api/now-reading — update the book by editing now-reading.json", textId: "Widget Now Reading terhubung ke /api/now-reading — update buku cukup edit now-reading.json" },
      { type: "feat", text: "Blog listing page metadata (title, description, OG image)", textId: "Metadata halaman listing blog (title, description, OG image)" },
      { type: "feat", text: "PWA service worker — offline support for visited pages & assets", textId: "Service worker PWA — dukungan offline untuk halaman & aset yang sudah dikunjungi" },
      { type: "feat", text: "Bilingual 404 page — EN/ID automatically from the URL locale", textId: "Halaman 404 bilingual — EN/ID otomatis berdasarkan locale URL" },
      { type: "feat", text: "Related posts at the end of every blog post, matched by tag", textId: "Related posts di akhir setiap post blog berdasarkan tag" },
      { type: "feat", text: "Uses page locale-aware metadata (EN/ID)", textId: "Metadata halaman Uses sadar locale (EN/ID)" },
      { type: "feat", text: "Facebook link in hero social links", textId: "Tautan Facebook di social links hero" },
      { type: "feat", text: "Mobile avatar with animated gradient ring in hero section", textId: "Avatar mobile dengan ring gradien beranimasi di hero section" },
      { type: "feat", text: "Command palette: blog search, theme toggle, Uses page shortcut", textId: "Command palette: pencarian blog, toggle tema, shortcut halaman Uses" },
      { type: "improve", text: "Lazy load SkillsSection — react-icons bundle deferred for better LCP performance", textId: "Lazy load SkillsSection — bundle react-icons di-defer untuk performa LCP lebih baik" },
      { type: "improve", text: "Decorative icons in the skills section get aria-hidden for accessibility", textId: "Ikon dekoratif di section skills diberi aria-hidden untuk aksesibilitas" },
      { type: "improve", text: "Social links extracted to a shared constant — no code duplication", textId: "Social links diekstrak ke konstanta bersama — tidak ada duplikasi kode" },
      { type: "improve", text: "Dark mode toggle does not animate on page transitions", textId: "Toggle dark mode tidak beranimasi saat pindah halaman" },
      { type: "improve", text: "Light mode — contrast reduced for eye comfort", textId: "Light mode — kontras dikurangi agar lebih nyaman di mata" },
      { type: "improve", text: "Certificate icons Frontend Masters & Dicoding Indonesia", textId: "Ikon sertifikat Frontend Masters & Dicoding Indonesia" },
      { type: "fix", text: "Production domain updated to nateeki.dev across all metadata, sitemap, and RSS", textId: "Domain produksi diperbarui ke nateeki.dev di semua metadata, sitemap, dan RSS" },
      { type: "remove", text: "Dead code local-post-list.tsx removed", textId: "Dead code local-post-list.tsx dihapus" },
    ],
  },
  {
    version: "2026.04",
    date: "2026-04",
    changes: [
      { type: "feat", text: "Clock widget (Jakarta GMT+7) in the widget sidebar", textId: "Widget jam (Jakarta GMT+7) di widget sidebar" },
      { type: "feat", text: "Blog MDX with Catppuccin syntax highlighting", textId: "Blog MDX dengan syntax highlighting Catppuccin" },
      { type: "feat", text: "Copy button on code blocks in blog posts", textId: "Tombol salin pada blok kode di post blog" },
      { type: "feat", text: "Reading progress bar on blog posts", textId: "Bar progres baca di post blog" },
      { type: "feat", text: "RSS feed at /feed.xml", textId: "RSS feed di /feed.xml" },
      { type: "feat", text: "Scroll progress indicator at the top of the page", textId: "Indikator progres scroll di atas halaman" },
      { type: "feat", text: "Back-to-top floating button", textId: "Tombol melayang kembali ke atas" },
      { type: "feat", text: "Per-post OG image from MDX frontmatter", textId: "OG image per-post dari frontmatter MDX" },
      { type: "feat", text: "Web app manifest (PWA-ready)", textId: "Web app manifest (siap PWA)" },
      { type: "feat", text: "Command palette (Ctrl+K) with real projects & certificates data", textId: "Command palette (Ctrl+K) dengan data projects & certificates asli" },
      { type: "feat", text: "Now Reading widget in the right sidebar", textId: "Widget Now Reading di sidebar kanan" },
      { type: "feat", text: "Contact form via Web3Forms", textId: "Form kontak via Web3Forms" },
      { type: "feat", text: "OG image for every page (project, blog, certificates, contact)", textId: "OG image per halaman (project, blog, certificates, contact)" },
      { type: "feat", text: "JSON-LD structured data (Person + WebSite schema)", textId: "Data terstruktur JSON-LD (skema Person + WebSite)" },
      { type: "feat", text: "Automatic sitemap.xml + robots.txt", textId: "Sitemap.xml + robots.txt otomatis" },
      { type: "improve", text: "Rate limiting on the contact API (3 req / 15 minutes)", textId: "Rate limiting di API contact (3 req / 15 menit)" },
      { type: "improve", text: "Canonical URL + hreflang alternates on every page", textId: "URL kanonis + alternate hreflang di setiap halaman" },
      { type: "improve", text: "Project card hover shadow + lift effect", textId: "Hover shadow + efek lift pada kartu proyek" },
      { type: "improve", text: "Consistent skeleton loaders across all widgets", textId: "Skeleton loader konsisten di semua widget" },
      { type: "improve", text: "Page transitions staggered fade per section", textId: "Transisi halaman fade staggered per section" },
    ],
  },
  {
    version: "2026.03",
    date: "2026-03",
    changes: [
      { type: "feat", text: "Project detail page /project/[slug]", textId: "Halaman detail proyek /project/[slug]" },
      { type: "feat", text: "Certificates page with real data (20+ certificates)", textId: "Halaman Certificates dengan data asli (20+ sertifikat)" },
      { type: "feat", text: "Bilingual support EN + ID via next-intl v4", textId: "Dukungan bilingual EN + ID via next-intl v4" },
      { type: "feat", text: "Vim-style j/k keyboard scrolling global", textId: "Scrolling keyboard gaya Vim j/k global" },
      { type: "improve", text: "Light mode palette darkened (Catppuccin Latte)", textId: "Palet light mode dipergelap (Catppuccin Latte)" },
      { type: "improve", text: "Dark mode as the default for all visitors", textId: "Dark mode sebagai default untuk semua pengunjung" },
      { type: "fix", text: "Brand icons (GitHub, Instagram, Twitter) — migrated from lucide to inline SVG", textId: "Ikon brand (GitHub, Instagram, Twitter) — migrasi dari lucide ke SVG inline" },
    ],
  },
  {
    version: "2026.02",
    date: "2026-02",
    changes: [
      { type: "feat", text: "Widget sidebar: Weather, Spotify, Duolingo, WakaTime, MonkeyType (Duolingo, WakaTime, MonkeyType later moved to the home page)", textId: "Widget sidebar: Weather, Spotify, Duolingo, WakaTime, MonkeyType (Duolingo, WakaTime, MonkeyType kemudian pindah ke halaman utama)" },
      { type: "feat", text: "GitHub projects API integration", textId: "Integrasi API proyek GitHub" },
      { type: "feat", text: "3-column layout (nav | content | widgets)", textId: "Layout 3 kolom (nav | konten | widget)" },
      { type: "improve", text: "Tailwind v4 CSS-first config + OKLCH color system", textId: "Konfigurasi CSS-first Tailwind v4 + sistem warna OKLCH" },
    ],
  },
  {
    version: "2026.01",
    date: "2026-01",
    semver: "v2.0",
    changes: [
      { type: "feat", text: "Portfolio v2 — rebuilt from scratch with the Next.js 16 App Router", textId: "Portfolio v2 — dibangun ulang dari nol dengan Next.js 16 App Router" },
      { type: "feat", text: "Catppuccin Mocha (dark) + Latte (light) theme", textId: "Tema Catppuccin Mocha (dark) + Latte (light)" },
      { type: "feat", text: "Turbopack dev server", textId: "Dev server Turbopack" },
      { type: "remove", text: "Portfolio v1 deprecated", textId: "Portfolio v1 dihentikan" },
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
                      <span className="text-sm text-muted-foreground leading-relaxed">
                        {locale === "id" && change.textId ? change.textId : change.text}
                      </span>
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
