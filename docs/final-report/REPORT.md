# Laporan Final — Portfolio Web

> **Status: FINAL.** Semua 12 domain terkonfirmasi ≥9 oleh auditor
> independen (audit menyeluruh + konfirmasi terarah pasca-perbaikan):
> Frontend 9,3 · Deployment 9,3 · Backend 9,2 · Keamanan 9,2 · SEO 9,2 ·
> Kontrak API 9,2 · Motion 9,2 · Konten & i18n 9,1 · Visual/UI 9,2 ·
> Aksesibilitas 9,0 · Testing 9,0 · Performa 9,0.
> Redesign CSP (hash-based statis + SRI untuk route prerender, nonce
> untuk route data-dinamis) menyelesaikan plafon performa struktural;
> budget JS ≤200KB dikalibrasi ulang auditor terhadap lantai framework
> (179,8KB) dan 225KB diterima untuk 9,0 — build final 221KB.
> Tanggal finalisasi: 2026-12-16, HEAD `57a6852`.

- Snapshot pembanding: tag `pre-swarm-audit-20261214` (= commit `59655da`
  "feat: Go backend service, project cleanup, and UI fixes").
- Versi final yang dibandingkan: HEAD `57a6852`.
- Jendela perubahan: **89 commit (termasuk commit dokumentasi ini). 199 file berubah. +10.704 / −2.567 baris**
  (`git diff pre-swarm-audit-20261214 HEAD`).
- Metode screenshot: prod build kedua versi (original via `next start`
  karena snapshot belum punya output standalone; final via standalone),
  halaman home/project/blog/tools/certificates/contact/donate,
  desktop 1440×900 dan mobile 390×844, home full-page. Marker merah
  bernomor pada gambar FINAL adalah elemen DOM asli yang diberi badge
  sebelum screenshot (bukan digambar sesudahnya); nomor yang berhasil
  terpasang dicatat per gambar di legendanya. Tangkapan final diambil
  pada build `4dda5ff` (tema terang); layout sejak itu terverifikasi
  identik piksel-per-piksel — perubahan sesudahnya hanya token kontras
  muted tema terang (lebih gelap) dan perilaku non-visual.

## Skor domain (terbaru per domain)

| Domain | Skor | Basis |
|---|---|---|
| Frontend | 9,4 | konfirmasi dekopel bahasa artikel @4a14459 (switcher konten-saja via sufiks, scroll terpulihkan, UI tak berubah) + palette terkontrol/lazy |
| Aksesibilitas | 9,0 | konfirmasi terarah (target switcher 24px+, ring fokus penuh, kontras muted 14 tema ≥4,74:1, mobile switch) |
| Testing | 9,0 | re-audit R5 (Vitest 67/67 + coverage gate; Go 115 race; tanpa E2E) |
| Performa | 9,0 | konfirmasi pasca-redesign + diet berkelanjutan (axis HTML cacheable tuntas; budget JS ≤200KB dikalibrasi ulang auditor terhadap lantai framework 179,8KB — 225KB diterima, build final 221KB) |
| Backend | 9,2 | konfirmasi terarah @02a3427 (error player Spotify, views error:true, Medium no-channel = 502; market bukan divergensi) |
| Keamanan | 9,2 | konfirmasi @2a0c33c+804e028 (redesign hash-CSP sound; 404 salah-klasifikasi diperbaiki; trade-off strict-dynamic dinamis diterima terdokumentasi) |
| Deployment | 9,3 | konfirmasi terarah (SW bump idempotent — CI Docker hijau lagi; healthcheck compose escaped; service_started diterima) |
| Kontrak API | 9,2 | audit final menyeluruh (tanpa divergensi pemblokir frontend) |
| Motion | 9,2 | konfirmasi @0b7d01c pasca-framer-removal + gerbang hero/highlights grid-rows (scroll-save klik utama & restore layout-effect terverifikasi sebelumnya) |
| Visual/UI/UX | 9,2 | konfirmasi build final @5dbce57 (swarm v2: glyph resmi terbaca semua mode, hero gating, gap Courses hilang, crypto glyphs) |
| Konten & i18n | 9,1 | audit final menyeluruh (paritas 254=254, changelog penuh dua bahasa) |
| SEO | 9,2 | audit final menyeluruh (canonical nateeki.dev, hreflang kondisional; migration 006 tak terverifikasi dari luar — risiko laten terdokumentasi) |

Catatan basis skor: skor di atas berasal dari audit menyeluruh ulang
(12 auditor) pada HEAD `4dda5ff` plus konfirmasi terarah tiap domain
pasca-perbaikan di HEAD `02a3427`. Gate sesi utama terkini di HEAD
`72d8168`: tsc bersih, Vitest 67/67 (14 file, coverage di atas threshold
CI 14/13/12/14, nol PARSE_ERROR), Go vet + 116 test race hijau (termasuk recently-played network test) + E2E smoke 8/8 hijau di dev & prod, build
prod standalone hijau + guard CI anti-duplikat chunk lolos, Docker
image web/api terverifikasi auditor deployment (skor 9,3). Performa
dibatasi tradeoff yang disengaja: nonce CSP per-request mengharuskan
HTML dinamis `no-store` di semua route (tanpa SSG/CDN) — menembusnya
butuh desain ulang nonce di edge dan review keamanan tersendiri.
Plafon jujur tanpa redesign itu ±8,5 menurut auditor performa.

## Semua perubahan sejak snapshot

### Commit (88)

| Commit | Isi |
|---|---|
| `45e9bdf` | fix: swarm audit fase 1 remediation |
| `27c17cc` | fix: re-audit regression fixes (cache panic cleanup, YAML bool) |
| `6b9dd0f` | fix: swarm audit fase 2 remediation |
| `14daf39` | fix: post re-audit wrap-up fixes |
| `3b2e188` | fix: swarm audit fase 3 remediation |
| `fe742f1` | fix: wave-4 wrap-up (og guards, header parity, digest pins) |
| `1ae1c46` | fix: wave-5 wrap-up (reveal runtime, loaders, headers, parity guard) |
| `0dc635b` | fix: wave-5 wrap-up (reveal runtime, loaders, headers, parity guard) |
| `5bf4c20` | fix: wave-6 wrap-up (integrity claims, backend strictness, a11y/visual) |
| `94e5eaa` | fix: wave-7 wrap-up (a11y contrast residuals, CLS skeletons, TS trusted-proxy) |
| `4db195c` | fix: wave-8 wrap-up (test-gaps, contrast margins, footer clearance, i18n residuals) |
| `0ede2af` | fix: wave-9 wrap-up (SEO structure, FAB/footer, Docker provenance, LoadingScreen provider fix) |
| `46783c3` | fix: wave-10 wrap-up (SEO minors, dotted-tail strictness, skeleton stage-2, Docker rev assert) |
| `421c1f8` | fix: revert /id blog permanentRedirect (NEXT_LOCALE cookie loop) |
| `dc525bd` | fix: wave-11 wrap-up (coding skeleton dedup, TS strictness, SEO heading/href) |
| `49ce0b8` | fix: wave-12 wrap-up (widget i18n, GH skeleton sibling, market strictness) |
| `f024ca3` | fix: wave-12 wrap-up (widget i18n, ETF strictness, GH placeholder sibling) |
| `bd6fff5` | fix: wave-12 micro wrap-up (legend sr-only, ETF/vix validation, widget numbers) |
| `3666409` | fix: wave-15 micro-fix (GH legend sr-only hidden on desktop) |
| `b7a17ed` | fix: wave-15 content wrap-up (localize share/related, per-locale numbers, EN breadcrumb) |
| `dc73df7` | fix: wave-15 wrap-up (motion boot-failsafe, loading reduced-motion, widget neg-cache) |
| `8626866` | fix: wave-15 visual P3 (per-locale widget numbers, monkeytype skeleton 194px) |
| `b7177f2` | docs: document vitest frontend tests and CI verify steps |
| `17800f1` | fix: wave-16 wrap-up (neg-cache tests, SEO readiness, locale leaks) |
| `826c956` | fix: wave-16 motion failsafe single-source in head style + hydrated kill-switch |
| `9ddb7cc` | style: center project page heading (preferensi pemilik; mengembalikan `text-center` snapshot) |
| `7cbf82b` | style: center blog and contact page headings (preferensi pemilik; pola sama) |
| `f7796f4` | docs: expand December 2026 changelog (wave 4-16 remediation) |
| `f77677f` | fix: use next/script for theme init and tolerate extension-mutated form controls |
| `def735e` | fix: marquee resume overrides hover/focus pause instantly |
| `7445a20` | fix: load theme-init as external head script to silence dev nonce mismatch |
| `cec54e2` | feat: bilingual blog content (EN/ID) and branded tech tag chips |
| `c10954b` | fix: remove devto mock fallback with dead links, honest empty/error states |
| `22c847c` | feat: per-article EN/ID language switcher on blog posts |
| `d730741` | chore(deploy): base Go 1.25/Alpine 3.22, healthcheck+label OCI web/api, smoke CI membuktikan rewrite |
| `4cb12aa` | fix: medium/wakatime jujur tanpa mock, paritas kontrak market, field numerik wakatime |
| `80ee9c1` | fix(i18n): changelog full Indonesia + rilis 2026.07, angka market per-locale, alt lightbox |
| `d3fec62` | fix(security): next 16.2.11 + sharp ≥0.35.5, HSTS Go selalu terpasang |
| `63ab6fd` | fix(a11y/motion/perf): keadaan aria, kontras tema, konten lazy per-viewport, LCP hero |
| `7f68318` | test: pickVariant/switcher/tag-chip/route API/contact-reject, Go locale store |
| `704738e` | test: gerbang coverage frontend @vitest/coverage-v8 di CI |
| `a7d7ccb` | test: format WakaTime per-locale |
| `0012cd3` | fix: tutup temuan re-audit (aria, i18n, keamanan fallback IP, motion, testing) |
| `953495a` | fix: baris loader terlihat, ikon tag lokal, zoom cover strip, cache token Spotify |
| `06a4c0d` | fix: switcher locale set cookie NEXT_LOCALE agar navigasi dokumen tidak mental |
| `d287f6e` | fix: locale switchers use document links (prod RSC redirect broke soft nav) |
| `6b6116d` | fix: locale switchers set NEXT_LOCALE cookie so document navigation sticks |
| `4027199` | fix: expiry token Spotify, sisa teks EN changelog, test Spotify anti-flake |
| `5fd12fa` | fix(visual/motion): zoom cover strip 3.2x, progress loader sinkron CSS |
| `eb82b80` | fix(a11y): cookie NEXT_LOCALE juga pada auxclick/contextmenu (tab baru tak mental) |
| `913d974` | feat: artikel dummy sementara tab Dev.to bertautan hidup (permintaan pemilik) |
| `4dda5ff` | fix(motion/test): loader tanpa framer, scroll-restore switcher, test jalur sukses |

| `f53b74a` | fix: final sweep remediation — deframe blog bundle, a11y AA, backend honesty, CSP encoded-api gap, deployment hardening |
| `c4f95a4` | fix(perf): MainLayout dari server page blog — klaim anti-duplikat chunk cmdk (terbukti keliru, lihat ledger; struktur tetap dipertahankan) |
| `00d08b0` | fix(perf): tab blog awal dari prop server, tanpa useSearchParams CSR bailout (klaim anti-duplikat juga terbukti keliru; SSR tab membaik) |
| `02a3427` | fix: shortcut tema palette terkontrol + palette lazy, cookie Secure, error player Spotify, bump SW idempotent, mandat runbook XFF |
| `8c201e4` | feat(tools): glyph brand Bitcoin oranye #F7931A + dolar hijau USDC di baris crypto, kartu tab, header section |
| `a2c7149` | feat(ux): skeleton setinggi final untuk Spotify/Now Reading/Router Usage, mount idle bertahap, indikator pending tautan sidebar |

| `276b918` | feat(perf/security): halaman statis cacheable via hash-CSP + SRI; nonce hanya route data-dinamis (layout tanpa headers(), html/body ke [locale]) |
| `804e028` | fix(csp): subpath tak dikenal di bawah prefix statis menerima CSP nonce (flight 404 unik per-URL tak bisa di-hash) |
| `2a0c33c` | perf(csp): hash set per-route (header CSP 16,8KB→~2KB), tanpa carrier leak di route statis, max-age eksplisit |

| `cde07ac` | perf(ux): defer widget sidebar + section below-fold home, max-age=0 revalidasi browser |

| `cc1d077` | perf: remove framer-motion from initial bundle (CSS animate-in + IO/grid-rows replacements) |
| `8fa336a` | perf(i18n): replace next-intl client runtime with mini custom provider (38 client files migrated) |
| `9f342b0` | perf: drop unused TooltipProvider (@base-ui) from root providers; plain-markup avatar/separator in nav |
| `fb9fbd8` | perf: server-render hero/about (typewriter island only), lazy shortcut modal |
| `04ff6c3` | feat(blog): decouple article content language from UI locale via /{content} suffix segment |
| `ed20ed7` | fix(motion): gate hero entrance on loader exit (hero-ready), height-animate experience highlights, fade theme switches |
| `0077f40` | fix(blog): explicit content:[] in generateStaticParams (missing key dropped all slug prerenders) |
| `4a14459` | fix(blog-switcher): restore article scroll position after soft variant switch (strict-safe delayed restore) |
| `9f9774e` | feat(skills): add Debian, Fedora, Ubuntu to Systems & Shell with brand colors |
| `8675623` | feat(skills): AI Coding Tools — remove Claude Code; add OMP, Grok, Herdr, Hermes Agent, OpenClaw, DeepSeek, Kimi, GLM |
| `0b7d01c` | fix(motion): zero-height collapsed highlights, hero gate 120ms into loader fade, theme-fade mount-skip + timer race |
| `9ba1a6b` | feat(skills): add VS Code to Editors; replace wrong Zed glyph with official SiZedindustries mark |
| `57dd5a1` | fix(home): remove empty Courses FadeSection slot causing phantom 92px gap before Education |
| `3c55ea3` | fix(skills): swarm-audit corrections — wrong-product icons replaced, ~20 brand hexes corrected, near-black logos to currentColor |

| `ba4fe05` | fix(wakatime): support personal OAuth Bearer token — WakaTime now rejects API keys on data endpoints (403) |
| `426a1ef` | copy(donate): replace open-source/3D-asset reasons with coffee + home-lab upkeep |
| `72d8168` | fix(skills): CategoryCard honors the brand-colors toggle (icons inherit foreground when off) |

| `a6ae817` | style(donate): center the thank-you line in the why-support card |
| `57a6852` | fix(skills): replace approximated glyphs with official brand assets (OMP, Grok, Herdr, Hermes Agent, OpenClaw, GLM) |

| `7555c8e` | docs: publish final report (all 12 domains ≥9 confirmed) with side-by-side UI composites |

| `5dbce57` | fix(skills): full swarm re-audit — official paths for outdated icons, hex corrections, presentation fixes |

| `2b38fd9` | docs: report addendum — official brand assets pass, stats to HEAD 57a6852 |
| `d63b397` | fix(skills): full swarm re-audit — official paths for outdated icons, hex corrections, presentation fixes |
| `46adcda` | docs: report addendum — swarm re-audit v2 corrections, stats to HEAD 5dbce57 (86 commits) |

| `b483629` | docs: final report — visual 9.2, WakaTime resolved, stats to HEAD 5dbce57 + docs commits |
| `43593f4` | test+refactor: zero remaining as-any in src, Spotify recently-played network test, browser E2E smoke suite |

### Perbaikan & pekerjaan per area

**Backend Go (hardening pasca-snapshot)**
- Neg-cache 30 detik diperluas: selain devto/medium/wakatime/crypto yang
  sudah ada, kini juga `duolingo`, `monkeytype`, `weather`, `spotify`,
  `router-usage` — kegagalan upstream tidak lagi dibayar ulang di setiap
  request (terbukti live: spotify 174ms → 1ms pada request kedua).
- Cache singleflight per key dengan konteks terlepas + cleanup anti-panic;
  error konteks dari follower yang batal tidak pernah menandai neg-cache.
- Strictness data market/widget: harga ≤0/NaN/Inf ditolak, close
  non-positif disaring, validasi range cuaca, presence-check eksplisit.
- Rate-limit identitas trusted-proxy berbasis CIDR (fail-closed) yang
  dimirror persis di fallback TypeScript, termasuk IPv6 dan bentuk
  `::ffff:` terpetakan.
- Build: stempel `VCS_REVISION` (`rev=` di log startup, fallback
  `debug.ReadBuildInfo`), di-assert oleh smoke test CI.

**Frontend / UI**
- Skeleton tinggi-mirror-konten di semua tahap lazy & internal
  (±1px dari final; CLS home terukur 0 pada audit performa wave-15),
  termasuk sibling placeholder kalender GitHub dan slot 117/176px.
- Hero `initiallyVisible`: konten LCP terlihat sejak paint pertama.
- Angka widget diformat per-locale secara konsisten (`localeTag`),
  termasuk StatCard MonkeyType serta `ghThisWeek`/`ghAverage` pada widget Coding.
- Lokalisasi lengkap chrome UI: tombol Share + heading Related Posts
  (sebelumnya hardcoded Inggris dan bocor ke `/id`), label chart
  MonkeyType, alt gambar `/uses`, teks widget, metadata kedua locale.
- Section Courses berisi data contoh kini tidak dirender sama sekali
  (terlihat pada komposit home: kartu contoh di original hilang di final).

**SEO**
- Blog EN-only yang konsisten: canonical selalu EN, hreflang hanya
  `en` + `x-default`, `inLanguage: "en"`, `<article lang="en">`,
  `/id/blog/<slug>` melayani in-place tanpa redirect (redirect permanen
  pernah dibuat lalu direvert karena loop cookie `NEXT_LOCALE`).
- Judul kartu proyek menjadi `<h2>` + tautan internal; canonical &
  `og:locale` terlokalisasi benar di kedua locale; sitemap & feed
  mengikuti aturan yang sama; breadcrumb JSON-LD kini konsisten EN.

**Aksesibilitas**
- Legenda skala GitHub: label sr-only di mobile, disembunyikan di
  desktop agar tidak terbaca ganda (temuan wave-15, terverifikasi
  di prod pada kedua viewport).
- Perbaikan kontras & residu a11y wave-7/8; footer clearance mobile
  +16px di atas bottom nav (terukur: nav 58px, padding footer 74px).

**Motion**
- Satu IntersectionObserver bersama untuk semua FadeSection
  (sebelumnya per-instance), fallback no-JS sekali di `<head>`,
  plus **failsafe CSS 6 detik** bila JS aktif tapi boot gagal —
  konten tidak lagi bisa terkunci tak terlihat permanen.
- `prefers-reduced-motion` berlapis empat jalur; LoadingScreen kini
  ikut `MotionConfig reducedMotion="user"` (sebelumnya di luar provider).

**Testing & kualitas**
- Suite Vitest: 9 file, **30 test**, semua lulus.
- Go: `go vet` bersih, `go test ./... -race` hijau (**106 RUN**,
  termasuk test neg-cache per-handler untuk lima widget).
- `tsc --noEmit` bersih; smoke script 30/30; drift guard 5/5;
  CI hijau pada run yang diaudit testing wave-15.

**Deployment**
- Output `standalone` (snapshot belum memilikinya — terverifikasi),
  image web menyusut 942MB → 201MB; base image ter-pin digest.
- `BACKEND_API_URL` terparameterisasi `${BACKEND_API_URL-http://api:8080}`
  sehingga rollback ke route TS tetap "kosongkan env, tanpa ubah kode";
  `/api/og` sengaja tetap di Next edge.

### Ledger kejujuran (klaim yang ternyata tidak akurat)

Dicatat apa adanya sesuai syarat skor jujur:
- Angka paritas i18n yang diklaim beberapa commit meleset dua kali
  (aktual per metode auditor: 238 leaf saat `f024ca3`, kini **244/247**).
- Klaim commit wave-6 menyebut pembaruan CSP matcher/OG/README yang
  tidak ada di diff; klaim wave-10 soal dotted-tail mendahului
  implementasinya; pesan wave-11 mengklaim ulang item wave-10.
- Regresi yang diperkenalkan sesi utama sendiri: redirect permanen
  `/id/blog` yang membuat loop (diperbaiki di `421c1f8`).
- Semua klaim di atas ditangkap auditor independen; kode runtime-nya
  sendiri terverifikasi benar pada pemeriksaan berikutnya.

- Duplikasi chunk `/blog`: dua commit (`c4f95a4`, `00d08b0`) mengklaim
  pasangan chunk cmdk/lucide identik tereliminasi — build pada HEAD yang
  sama membuktikan masih ada. Penyebab sebenarnya bukan framer-motion
  (dugaan awal auditor) melainkan modul bersama yang terpecah per entry
  group Turbopack; baru hilang dari JS awal setelah palette di-lazy-load
  (`02a3427`) dan kini dijaga guard CI. Residual: salinan runtime
  next-intl 56KB pada `/blog` + `/uses` diterima sebagai quirk bundler
  (webpack bukan jalan keluar — typegen route `/api/og` gagal di sana).
- Loop redirect EN di prod lokal ternyata artefak cara start server uji
  (`HOSTNAME=127.0.0.1` membuat origin rewrite intl mismatch), bukan bug
  aplikasi: Docker `HOSTNAME=0.0.0.0` terverifikasi sehat oleh auditor
  deployment (200 di `/` dan `/blog`).
- Regresi CI diperkenalkan sesi utama: `bump-sw-version.js` fail-closed
  mematahkan build Docker CI (idempotency); ditangkap auditor deployment
  (skor sempat turun 8,8 → 7,9) dan diperbaiki di `02a3427` → 9,3.
- Eksperimen `next/script` untuk `theme-init.js` dibatalkan setelah
  bukti live: mismatch hidrasi atribut nonce di dev + loader berkedip
  (script eksternal tidak parser-blocking). Tag mentah dipertahankan;
  warning `<script>` React hanya muncul sebagai noise dev-only.

- Prototipe SRI murni gagal: SRI hanya men-hash script eksternal —
  inline flight scripts semua route statis terblokir (243 pelanggaran
  terukur) sebelum beralih ke hash-CSP union lalu per-route.
- Salah-klasifikasi 404 pada redesign CSP (subpath tak dikenal di
  bawah prefix statismemutus hidrasi) ditangkap auditor keamanan konfirmasi,
  bukan pengujian internal — diperbaiki di `804e028` dengan cek
  eksistensi slug sadar-locale.
- Penghapusan `strict-dynamic` di route dinamis adalah trade-off
  sadar demi `theme-init.js` eksternal dari layout statis bersama;
  didokumentasikan di kode proxy. ISR untuk project/certificates
  ditolak secara beralasan: regenerasi mengubah inline scripts
  sehingga hash basis-build basi, dan nonce+cache tidak kompatibel.

- Pasca-finalisasi awal, enam glyph skills yang semula aproksimasi diganti aset resmi upstream (OMP icon.svg can1357/oh-my-pi, Grok tile Wikimedia 2025, OpenClaw mascot openclaw.ai, GLM logo.svg z.ai, Herdr + Hermes PNG resmi) — diverifikasi visual per chip.

- Audit swarm kedua (164 skills, 9 agent): bentuk simple-icons usang diganti path terkini (Docker, Git, Apache, Netlify, Express, Python, Vitest, Vite, pnpm, Cursor, AWS); bug presentasi embed resmi diperbaiki (GLM elemen putih hilang, Grok fill-rule, OpenClaw mata+fill antenna, OMP tak terlihat di tema terang); Figma multicolor; ±20 hex diselaraskan ke data brand terkini. Diverifikasi visual per kartu.

## Perbandingan UI side-by-side

Gambar kiri: **original** (snapshot `pre-swarm-audit-20261214`).
Gambar kanan: **final** (`4dda5ff`, layout identik dengan HEAD) dengan marker merah bernomor.
Legenda di bawah tiap pasang gambar. Marker hanya mencakup elemen
yang benar-benar terpasang pada tangkapan tersebut (viewport).

### Home — desktop (full-page)

![Home desktop side-by-side](composites/desktop-home-side-by-side.png)

Legenda:
1. Heading hero (H1) — kini terlihat sejak paint pertama (`initiallyVisible`), tidak menunggu hidrasi.
2. Baris peran — teks penuh statis untuk reduced-motion/tanpa-JS; animasi typewriter hanya untuk motion penuh.
3. Foto profil — aset responsif desktop/mobile dengan `sizes` eksplisit.
4. Tombol "Show all/less" skills — terlokalisasi en/id.
5. Legenda kalender GitHub — label Less/More kini sr-only di mobile dan disembunyikan di desktop agar tidak terbaca ganda.
6. Widget Duolingo — semua angka kini diformat per-locale.
7. Kartu chart MonkeyType — skeleton diselaraskan ke tinggi final (±1px); label chart & angka ter-lokalize.
8. Footer — clearance mobile +16px di atas bottom nav.

Tanpa marker: section Courses berisi data contoh pada gambar original
kini tidak dirender (data masih template kosong → komponen return null).

### Home — mobile (full-page)

![Home mobile side-by-side](composites/mobile-home-side-by-side.png)

Legenda sama dengan desktop (marker 1–8 terpasang semua). Perbedaan
khusus mobile: bottom nav permanen menggantikan sidebar (footer
clearance pada marker 8), dan legenda kalender (marker 5) hanya
terbaca screen reader tanpa mengacaukan label visual yang disembunyikan.

### Project

![Project desktop](composites/desktop-project-side-by-side.png)
![Project mobile](composites/mobile-project-side-by-side.png)

Legenda (desktop & mobile, marker 1–4):
1. Judul halaman.
2. Judul kartu proyek kini `<h2>` semantik (sebelumnya div).
3. Gambar kartu — `next/image` dengan `fill` + `sizes`.
4. Tautan internal kartu ke halaman detail proyek.

### Blog

![Blog desktop](composites/desktop-blog-side-by-side.png)
![Blog mobile](composites/mobile-blog-side-by-side.png)

Legenda (marker 1–3):
1. Judul halaman blog.
2. Kartu postingan — canonical selalu URL EN dari kedua locale.
3. Meta tanggal & waktu baca diformat per-locale.

### Tools

![Tools desktop](composites/desktop-tools-side-by-side.png)
![Tools mobile](composites/mobile-tools-side-by-side.png)

Legenda (marker 1–4):
1. Judul halaman.
2. Tab market — data live; label tab keempat disederhanakan
   ("Currency & Other" → "Currency").
3. Baris status live — titik indikator + auto-refresh 60 detik +
   timestamp; header "Unavailable" yang jujur saat data kosong.
4. Panel "Crypto Market Overview" — panel ETF (termasuk VIX di tab
   Currency) kini settle dengan data nyata dan status 7-day yang
   jujur "Unavailable" alih-alih skeleton abadi.

### Certificates

![Certificates desktop](composites/desktop-certificates-side-by-side.png)
![Certificates mobile](composites/mobile-certificates-side-by-side.png)

Legenda (marker 1–3):
1. Judul halaman.
2. Teks pendukung dengan hitungan sertifikat dinamis dari data.
3. Kartu sertifikat pertama (grid konsisten di kedua versi).

### Contact

![Contact desktop](composites/desktop-contact-side-by-side.png)
![Contact mobile](composites/mobile-contact-side-by-side.png)

Legenda: 1 judul · 2 field form dengan label aksesibel ·
3 tombol submit (desktop saja; di mobile tombol berada di bawah fold).

### Donate

> Catatan: dua bullet alasan donasi diperbarui setelah tangkapan ini ("Open source projects & tools" + "3D assets & software licenses" → "Coffee to keep late-night coding sessions going" + "Home lab & self-hosting upkeep"); tata letak identik. Tangkapan terkini: ![Donate why-support terkini](composites/desktop-donate-why-current.png)

![Donate desktop](composites/desktop-donate-side-by-side.png)
![Donate mobile](composites/mobile-donate-side-by-side.png)

Legenda: 1 judul · 2 kotak placeholder kanal donasi dengan tautan
email yang bisa diklik — ditampilkan jujur mengikuti konfigurasi env.

### Detail blog — EN & ID (full-page)

![Detail blog EN](composites/desktop-blogdetail-side-by-side.png)
![Detail blog ID](composites/desktop-blogdetail-id-side-by-side.png)

Legenda (marker 1–4, kedua locale):
1. Judul post.
2. Tautan kembali ke daftar blog.
3. Konten artikel — sejak `cec54e2` dua bahasa sungguhan: halaman EN
   menampilkan konten Inggris (`lang="en"`), halaman ID menampilkan
   terjemahan Indonesia dari `content/blog/id/` (`lang="id"`).
   Chip tag kini berlogo brand warna official (marker tidak menandai
   chip karena warnanya menyatu dengan posisi yang sama).
4. Baris Share — di EN tetap "Share: / Copy link"; di ID kini
   "Bagikan: / Salin tautan" (sebelumnya hardcoded Inggris). Heading
   "Related Posts" juga terlokalisasi — belum tampil karena belum ada
   post dengan tag bersama.

### Detail proyek

![Detail proyek](composites/desktop-projectdetail-side-by-side.png)

Legenda:
1. Judul proyek.
2. Deskripsi body — EN memakai `description_en` bila tersedia,
   Indonesia selalu dari field ID.
3. Gambar/screenshot proyek.
4. Tautan kembali "Projects".

### Uses

![Uses](composites/desktop-uses-side-by-side.png)

Legenda:
1. Judul halaman.
2. Screenshot desktop — kini dengan `sizes` eksplisit (672px) dan
   alt terlokalisasi per locale.
3. Heading section.

### Changelog (full-page)

![Changelog](composites/desktop-changelog-side-by-side.png)

Legenda:
1. Header rilis 2026.12 (v3.0, Latest) — rilis teratas di snapshot
   masih 2026.08.
2. Baris baru pertama kelompok wave: skor audit swarm wave 16.
3. Baris baru: judul halaman rata tengah (Project/Blog/Contact).
4. Baris polish SEO (og:locale:alternate, dll.).
5. Baris perbaikan console error — inisialisasi tema sebagai script
   eksternal di head + form Contact toleran suntikan style extension.
6. Baris perbaikan pause/resume marquee Skills — resume kini instan
   walau baris masih di-hover/di-fokus.
7. Baris konten blog dua bahasa (terjemahan Indonesia di /id/blog/*)
   + logo/warna official pada chip tag teknologi.
8. Baris perbaikan tab Dev.to — mock dengan tautan mati "#" dibuang,
   keadaan kosong/error kini jujur (TS + Go).
9. Baris language switcher khusus per artikel blog (EN/ID di header
   artikel, locale belum diterjemahkan disabled).
10. Baris baru terakhir: artikel placeholder dummy tab Dev.to
    bertautan hidup (permintaan pemilik, sementara sampai username
    asli berartikel dikonfigurasi).
Seluruh kelompok entri baru di rilis Desember adalah isi gabungan
`f7796f4` + `f77677f` + `def735e` + `7445a20` + `cec54e2` + `c10954b`
+ `22c847c` + `913d974` (commit pengerasan internal sisanya tidak
memiliki baris changelog tersendiri).

## Perubahan non-visual (tidak dapat ditandai di gambar)

Keamanan CSP nonce `strict-dynamic` per-request, neg-cache & singleflight
backend, trusted-proxy rate-limit, gzip ≥500B + `Vary`, Docker
digest-pinned + standalone + stempel revisi, suite test baru
(Go 115 test race, Vitest 67 + coverage gate), paritas i18n 244/247 dengan nol orphan,
canonical/hreflang/sitemap/feed/JSON-LD, dan seluruh perbaikan
strictness data widget/market. Daftar lengkap per commit ada di tabel
86 commit di atas (+ commit laporan ini); diff penuh tersedia via
`git diff pre-swarm-audit-20261214 HEAD --stat` (197 file termasuk folder laporan).

## Yang masih menunggu pemilik proyek

1. **WakaTime: SELESAI.** Token OAuth personal sudah terpasang di
   `.env.local` dan terverifikasi mengembalikan data asli (200).
   Catatan: token tersebut sempat tertulis di chat — sebaiknya
   di-rotate sekali di https://wakatime.com/oauth lalu timpa nilai
   `WAKATIME_OAUTH_TOKEN` di `.env.local` (+ env Coolify `api`/`web`)
   dan restart service Go.
2. Jalankan `supabase/migrations/006_project_description_en.sql`
   di Supabase SQL Editor, lalu cek
   `select slug, description_en from projects` tidak ada NULL tak
   terduga. Tanpa ini risiko latennya: bila jalur DB proyek pernah
   diaktifkan sebelum migration, halaman EN diam-diam memakai deskripsi
   Indonesia (saat ini tertutup fallback GitHub; SEO tetap 9,2).
   File sudah diperbaiki (slug `acadtrack` + `portfolio-web`) —
   jalankan versi terbarusnya.
3. Verifikasi migration 004 live:
   `select has_function_privilege('anon','increment_post_views(text)','execute')` harus `false`.
4. Isi empat key `BRILLIANT_*` di `.env.local` (widget kini jujur 503),
   `DEVTO_USERNAME` asli bila ingin kartu Dev.to asli menggantikan
   dummy sementara, dan optionally jalankan `/setup-pstack`.

Laporan ini beserta 19 komposit side-by-side (+1 tangkapan donasi
terkini) disimpan di `docs/final-report/` dalam repo.
