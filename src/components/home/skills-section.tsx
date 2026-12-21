"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "@/lib/i18n-client";
import { ChevronDown, ChevronUp, Palette } from "lucide-react";
import {
  SiReact, SiNextdotjs, SiTypescript, SiJavascript, SiVuedotjs,
  SiTailwindcss, SiHtml5, SiCss, SiSvelte, SiFramer, SiAstro,
  SiThreedotjs, SiVite, SiFlutter, SiBootstrap,
  SiChakraui, SiMui, SiAntdesign, SiStyledcomponents, SiMantine,
  SiNodedotjs, SiGo, SiPython, SiFastapi, SiExpress, SiFastify,
  SiDjango, SiFlask, SiSpringboot, SiDotnet, SiLaravel, SiNestjs,
  SiGraphql, SiTrpc, SiSocketdotio, SiRabbitmq,
  SiKotlin, SiRust, SiPhp, SiDart,
  SiPostgresql, SiSupabase, SiSqlite, SiMongodb, SiRedis, SiPrisma,
  SiMariadb, SiFirebase,
  SiDocker, SiPortainer, SiGit, SiGithubactions, SiGitlab,
  SiVercel, SiNginx, SiNetlify, SiRailway,
  SiDigitalocean, SiApache, SiGooglecloud, SiJenkins,
  SiCypress, SiVitest, SiPostman, SiRedux,
  SiWebpack, SiTurborepo, SiEsbuild, SiSwc, SiBabel, SiNx,
  SiReactquery, SiZod, SiPnpm, SiBun, SiBlender, SiGnubash, SiLinux,
  SiRecoil,
  SiDeno, SiHono, SiDrizzle, SiCloudflare, SiTauri, SiStorybook,
  SiLit, SiSolid, SiQwik, SiRemix, SiNuxt, SiBiome, SiPodman,
  SiKubernetes, SiHelm, SiTerraform, SiAnsible, SiGrafana,
  SiPrometheus, SiSentry, SiPlanetscale, SiTurso, SiTestinglibrary,
  SiNpm, SiYarn, SiTmux, SiStarship, SiNixos, SiFreebsd, SiArchlinux,
  SiZsh, SiFishshell, SiClaude, SiOpenai, SiGithubcopilot,
  SiPfsense, SiOpnsense, SiOpenwrt, SiNextdns, SiQuad9,
  SiZenbrowser, SiPihole, SiAdguard, SiWireguard,
  SiTailscale, SiMullvad, SiOpenvpn,
  SiFirefoxbrowser, SiBrave, SiTorbrowser,
  SiTruenas, SiUnraid, SiProxmox, SiVim, SiNeovim, SiI3, SiBspwm, SiDwm, SiSway,
  SiDebian, SiFedora, SiUbuntu, SiZedindustries,
} from "react-icons/si";
import { FaJava, FaAws } from "react-icons/fa";
import type { IconType } from "react-icons";
import {
  OmarchyIcon,
  CursorIcon,
  OpencodeIcon,
  PiIcon,
  HeliumIcon,
  ShadcnIcon,
  GhosttyIcon,
  KittyIcon,
  HyprlandIcon,
  VsCodeIcon,
  NiriIcon,
  OmpIcon,
  GrokIcon,
  HerdrIcon,
  OpenClawIcon,
  DeepSeekIcon,
  KimiIcon,
  GlmIcon,
  FigmaIcon,
  HermesAgentIcon,
  ZustandIcon,
  RestApiIcon,
  DockerIcon,
  GitIcon,
  ApacheIcon,
  NetlifyIcon,
  ExpressIcon,
  PythonIcon,
  VitestIcon,
  ViteIcon,
  PnpmIcon,
  AwsIcon,
} from "@/components/icons/custom-icons";

interface Skill {
  name: string;
  icon: IconType;
  color: string;
}

type Category = {
  name: string;
  skills: Skill[];
};

const S = (name: string, icon: IconType, color: string): Skill => ({ name, icon, color });
const CURR = "currentColor";

const CATEGORIES: Category[] = [
  {
    name: "Frontend Development",
    skills: [
      S("React",         SiReact,      "#61DAFB"),
      S("Next.js",       SiNextdotjs,  CURR),
      S("TypeScript",    SiTypescript, "#3178C6"),
      S("JavaScript",    SiJavascript, "#F7DF1E"),
      S("Vue.js",        SiVuedotjs,   "#4FC08D"),
      S("Astro",         SiAstro,      "#BC52EE"),
      S("Svelte",        SiSvelte,     "#FF3E00"),
      S("Remix", SiRemix, CURR),
      S("SolidJS",       SiSolid,      "#2C4F7C"),
      S("Qwik",          SiQwik,       "#AC7EF4"),
      S("Lit",           SiLit,        "#324FFF"),
      S("HTML5",         SiHtml5,      "#E34F26"),
      S("CSS", SiCss, "#663399"),
    ],
  },
  {
    name: "UI/UX & Libraries",
    skills: [
      S("Tailwind CSS",      SiTailwindcss,      "#06B6D4"),
      S("shadcn/ui", ShadcnIcon, CURR),
      S("Framer", SiFramer, "#0055FF"),
      S("Figma", FigmaIcon, "#F24E1E"),
      S("MUI",               SiMui,              "#007FFF"),
      S("Chakra UI", SiChakraui, "#1BB2A9"),
      S("Ant Design",        SiAntdesign,        "#0170FE"),
      S("Bootstrap",         SiBootstrap,        "#7952B3"),
      S("Mantine",           SiMantine,          "#339AF0"),
      S("Styled Components", SiStyledcomponents, "#DB7093"),
    ],
  },
  {
    name: "Backend Development",
    skills: [
      S("Node.js",    SiNodedotjs,   "#5FA04E"),
      S("Express", ExpressIcon, CURR),
      S("NestJS",     SiNestjs,      "#E0234E"),
      S("Fastify",    SiFastify,     CURR),
      S("Hono",       SiHono,        "#E36002"),
      S("Deno", SiDeno, CURR),
      S("Go",         SiGo,          "#00ADD8"),
      S("FastAPI",    SiFastapi,     "#009688"),
      S("Django", SiDjango, CURR),
      S("Flask", SiFlask, "#3BABC3"),
      S("Laravel",    SiLaravel,     "#FF2D20"),
      S("Spring Boot",SiSpringboot,  "#6DB33F"),
      S(".NET", SiDotnet, "#512BD4"),
      S("GraphQL",    SiGraphql,     "#E10098"),
      S("tRPC",       SiTrpc,        "#2596BE"),
      S("Socket.io",  SiSocketdotio, CURR),
      S("RabbitMQ",   SiRabbitmq,    "#FF6600"),
      S("REST API", RestApiIcon, "#94A3B8"),
      S("Zod", SiZod, "#408AFF"),
    ],
  },
  {
    name: "Programming Languages",
    skills: [
      S("TypeScript", SiTypescript, "#3178C6"),
      S("JavaScript", SiJavascript, "#F7DF1E"),
      S("Python", PythonIcon, "#3776AB"),
      S("Go",         SiGo,         "#00ADD8"),
      S("Java", FaJava, "#ED8B00"),
      S("Kotlin",     SiKotlin,     "#7F52FF"),
      S("Rust", SiRust, CURR),
      S("PHP",        SiPhp,        "#777BB4"),
      S("Dart",       SiDart,       "#0175C2"),
    ],
  },
  {
    name: "Databases",
    skills: [
      S("PostgreSQL", SiPostgresql, "#4169E1"),
      S("MongoDB",    SiMongodb,    "#47A248"),
      S("Redis",      SiRedis,      "#FF4438"),
      S("SQLite", SiSqlite, CURR),
      S("MariaDB", SiMariadb, CURR),
      S("Firebase",   SiFirebase,   "#DD2C00"),
      S("Supabase",   SiSupabase,   "#3FCF8E"),
      S("Prisma", SiPrisma, CURR),
      S("Drizzle",    SiDrizzle,    "#C5F74F"),
      S("PlanetScale", SiPlanetscale, CURR),
      S("Turso",      SiTurso,      "#4FF8D2"),
    ],
  },
  {
    name: "DevOps & Cloud",
    skills: [
      S("Docker", DockerIcon, "#2496ED"),
      S("Podman",         SiPodman,     "#892CA0"),
      S("Kubernetes",     SiKubernetes, "#326CE5"),
      S("Helm", SiHelm, CURR),
      S("Terraform",      SiTerraform,  "#844FBA"),
      S("Ansible",        SiAnsible,    "#EE0000"),
      S("Portainer",      SiPortainer,  "#13BEF9"),
      S("Git", GitIcon, "#F05032"),
      S("GitHub Actions", SiGithubactions, "#2088FF"),
      S("GitLab", SiGitlab, "#FC6D26"),
      S("Jenkins",        SiJenkins,    "#D24939"),
      S("AWS", AwsIcon, CURR),
      S("Google Cloud",   SiGooglecloud,"#4285F4"),
      S("Cloudflare",     SiCloudflare, "#F38020"),
      S("Vercel",         SiVercel,     CURR),
      S("Netlify", NetlifyIcon, "#00C7B7"),
      S("Railway",        SiRailway,    CURR),
      S("DigitalOcean",   SiDigitalocean,"#0080FF"),
      S("NGINX", SiNginx, "#009639"),
      S("Apache", ApacheIcon, "#D22128"),
    ],
  },
  {
    name: "Testing & Quality",
    skills: [
      S("Cypress",         SiCypress,         "#69D3A7"),
      S("Vitest", VitestIcon, "#00FF74"),
      S("Storybook",       SiStorybook,       "#FF4785"),
      S("Testing Library", SiTestinglibrary,  "#E33332"),
      S("Postman",         SiPostman,         "#FF6C37"),
    ],
  },
  {
    name: "State Management",
    skills: [
      S("Redux",        SiRedux,        "#764ABC"),
      S("React Query",  SiReactquery,   "#FF4154"),
      S("Recoil",       SiRecoil,       "#3578E5"),
      S("Zustand", ZustandIcon, "#B07D4F"),
    ],
  },
  {
    name: "Build Tools",
    skills: [
      S("Vite", ViteIcon, "#9135FF"),
      S("Webpack", SiWebpack,  "#8DD6F9"),
      S("Turborepo", SiTurborepo, "#FF1E56"),
      S("esbuild", SiEsbuild,  "#FFCF00"),
      S("SWC", SiSwc, "#F8C457"),
      S("Babel",   SiBabel,    "#F9DC3E"),
      S("Biome",   SiBiome,    "#60A5FA"),
      S("Nx",      SiNx,       "#143055"),
      S("Bun", SiBun, CURR),
      S("pnpm", PnpmIcon, "#F69220"),
      S("npm",     SiNpm,      "#CB3837"),
      S("Yarn",    SiYarn,     "#2C8EBB"),
    ],
  },
  {
    name: "Systems & Shell",
    skills: [
      S("Linux",    SiLinux,     "#FCC624"),
      S("Arch Linux", SiArchlinux,"#1793D1"),
      S("Debian", SiDebian, "#A81D33"),
      S("Fedora",     SiFedora,    "#51A2DA"),
      S("Ubuntu",     SiUbuntu,    "#E95420"),
      S("Omarchy",  OmarchyIcon, "#9ECE6A"),
      S("Hyprland", HyprlandIcon, "#58E1FF"),
      S("i3", SiI3, "#52C0FF"),
      S("Sway", SiSway, "#68751C"),
      S("bspwm", SiBspwm, CURR),
      S("dwm",      SiDwm,       "#1177AA"),
      S("Niri", NiriIcon, "#D55C44"),
      S("NixOS",    SiNixos,     "#5277C3"),
      S("FreeBSD",  SiFreebsd,   "#AB2B28"),
      S("Bash",     SiGnubash,   "#4EAA25"),
      S("Zsh",      SiZsh,       "#F15A24"),
      S("Fish",     SiFishshell, "#34C534"),
      S("Tmux",     SiTmux,      "#1BB91F"),
      S("Starship", SiStarship,  "#DD0B78"),
      S("Ghostty", GhosttyIcon, "#3551F3"),
      S("Kitty",    KittyIcon,  CURR),
    ],
  },
  {
    name: "Editors",
    skills: [
      S("Vim",     SiVim,     "#019733"),
      S("Neovim",  SiNeovim,  "#57A143"),
      S("Zed", SiZedindustries, "#084CCF"),
      S("VS Code", VsCodeIcon,      "#007ACC"),
    ],
  },
  {
    name: "Monitoring & Observability",
    skills: [
      S("Grafana",    SiGrafana,    "#F46800"),
      S("Prometheus", SiPrometheus, "#E6522C"),
      S("Sentry", SiSentry, CURR),
    ],
  },
  {
    name: "Desktop & Mobile",
    skills: [
      S("Tauri",   SiTauri,   "#24C8D8"),
      S("Flutter", SiFlutter, "#02569B"),
      S("Blender", SiBlender,  "#E87D0D"),
    ],
  },
  {
    name: "AI Coding Tools",
    skills: [
      S("Claude",       SiClaude,        "#D97757"),
      S("OpenAI",      SiOpenai,        "#10A37F"),
      S("OpenCode",     OpencodeIcon,    CURR),
      S("Cursor", CursorIcon, CURR),
      S("Pi", PiIcon, CURR),
      S("GitHub Copilot", SiGithubcopilot, CURR),
      S("OMP",            OmpIcon,       "#A78BFA"),
      S("Grok",           GrokIcon,      "#A3A3A3"),
      S("Herdr",          HerdrIcon,     "#2DD4BF"),
      S("Hermes Agent", HermesAgentIcon, "#C9A227"),
      S("OpenClaw", OpenClawIcon, "#FF4D4D"),
      S("DeepSeek", DeepSeekIcon, "#5786FE"),
      S("Kimi", KimiIcon, CURR),
      S("GLM",            GlmIcon,       "#5B8CFF"),
    ],
  },
  {
    name: "Networking & DNS",
    skills: [
      S("pfSense", SiPfsense, CURR),
      S("OPNsense", SiOpnsense, "#E44A20"),
      S("OpenWrt",   SiOpenwrt,   "#00B5E2"),
      S("Pi-hole",   SiPihole,    "#96060C"),
      S("AdGuard",   SiAdguard,   "#68BC71"),
      S("NextDNS", SiNextdns, "#007BFF"),
      S("Quad9", SiQuad9, "#DC205E"),
      S("WireGuard", SiWireguard, "#88171A"),
      S("Tailscale", SiTailscale, CURR),
      S("Mullvad", SiMullvad, CURR),
      S("OpenVPN",   SiOpenvpn,   "#EA7E20"),
    ],
  },
  {
    name: "Self-Hosting & NAS",
    skills: [
      S("TrueNAS", SiTruenas, "#0095D5"),
      S("Unraid", SiUnraid, "#F15A2C"),
      S("Proxmox",  SiProxmox,  "#E57000"),
    ],
  },
  {
    name: "Browsers",
    skills: [
      S("Zen Browser", SiZenbrowser, "#F76F53"),
      S("Firefox",     SiFirefoxbrowser,"#FF7139"),
      S("Brave",       SiBrave,         "#FB542B"),
      S("Tor Browser", SiTorbrowser, "#7D4698"),
      S("Helium", HeliumIcon, "#3450D1"),
    ],
  },
];

const ALL_SKILLS = CATEGORIES.flatMap((c) => c.skills);
const UNIQUE = [...new Map(ALL_SKILLS.map((s) => [s.name, s])).values()];

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

const PER_ROW = Math.ceil(UNIQUE.length / 3);
const [row1, row2, row3] = chunk(UNIQUE, PER_ROW);

function SkillChip({
  skill,
  colored = false,
  onToggle,
  tabIndex,
}: {
  skill: Skill;
  colored?: boolean;
  onToggle?: (name: string) => void;
  tabIndex?: number;
}) {
  const Icon = skill.icon;
  // Salinan kedua marquee berada di dalam aria-hidden, tetapi marquee
  // menggerakkan kedua salinan bergantian melalui posisi yang sama,
  // jadi salinan duplikat ikut dirender sebagai tombol agar klik mouse
  // selalu mengenai elemen hidup. Komprominya: salinan duplikat hanya
  // untuk klik mouse dengan tabIndex -1, tidak masuk urutan Tab;
  // pengguna keyboard memakai salinan pertama. Warna per skill
  // dikendalikan Set bersama dari SkillsSection sehingga kedua salinan
  // selalu sinkron.
  const className = onToggle
    ? "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground select-none transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    : "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground select-none";
  const content = (
    <>
      <Icon
        className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors"
        style={colored ? { color: skill.color } : undefined}
        aria-hidden="true"
      />
      {skill.name}
    </>
  );
  if (onToggle) {
    return (
      <button
        type="button"
        tabIndex={tabIndex}
        aria-pressed={colored}
        onClick={(e) => {
          onToggle(skill.name);
          // Klik pointer (detail > 0): lepas fokus agar focusPaused di
          // baris tidak menahan animasi setelah pointer pergi. Aktivasi
          // keyboard (detail 0) tetap fokus supaya baris pause terbaca.
          if (e.detail > 0) e.currentTarget.blur();
        }}
        className={className}
      >
        {content}
      </button>
    );
  }
  return <span className={className}>{content}</span>;
}

function MarqueeRow({
  skills,
  reverse = false,
  coloredNames,
  onToggleSkill,
}: {
  skills: Skill[];
  reverse?: boolean;
  coloredNames: ReadonlySet<string>;
  onToggleSkill?: (name: string) => void;
}) {
  const tMarquee = useTranslations("common");
  const cls = reverse ? "animate-marquee-reverse" : "animate-marquee";
  const rowRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);

  // Pause animasi saat baris di luar viewport (hemat komposit/CPU) dan
  // sesaat saat disentuh (chip tidak kabur saat hendak dibaca di mobile).
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const [userPaused, setUserPaused] = useState(false);
  // Hover/fokus mem-pause baris agar chip bisa dibaca, TAPI resume
  // eksplisit lewat tombol harus menang atas keduanya. Sebelumnya
  // pause dipasang lewat CSS :hover/:focus-within pada container yang
  // juga memuat tombolnya, sehingga klik resume terasa tidak berefek
  // sampai pointer/fokus pergi (delay >4 detik di mata pengguna).
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [explicitRun, setExplicitRun] = useState(false);
  const touchTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(touchTimerRef.current), []);
  // Preseden: paksa pause (offscreen/sentuhan/user) > resume eksplisit
  // > hover/fokus. willChange hanya saat baris terlihat agar layer
  // komposit tidak dialokasikan permanen.
  const trackStyle = {
    willChange: inView ? "transform" : "auto",
    ...(!inView || touchPaused || userPaused
      ? { animationPlayState: "paused" as const }
      : explicitRun
        ? { animationPlayState: "running" as const }
        : hoverPaused || focusPaused
          ? { animationPlayState: "paused" as const }
          : {}),
  };

  return (
    <div
      ref={rowRef}
      className="group relative flex gap-2 overflow-hidden"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => {
        setHoverPaused(false);
        setExplicitRun(false);
      }}
      onFocus={() => setFocusPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setFocusPaused(false);
          setExplicitRun(false);
        }
      }}
      onTouchStart={() => {
        window.clearTimeout(touchTimerRef.current);
        setTouchPaused(true);
      }}
      onTouchEnd={() => {
        window.clearTimeout(touchTimerRef.current);
        // Hover dari event mouse kompatibilitas sentuhan juga dibersihkan
        // agar baris tidak macet paused setelah timer sentuh selesai.
        touchTimerRef.current = window.setTimeout(() => {
          setTouchPaused(false);
          setHoverPaused(false);
        }, 1200);
      }}
      onTouchCancel={() => {
        window.clearTimeout(touchTimerRef.current);
        setTouchPaused(false);
        setHoverPaused(false);
      }}
    >
      <div className={`flex shrink-0 gap-2 ${cls}`} style={trackStyle}>
        {skills.map((s) => (
          <SkillChip
            key={`a-${s.name}`}
            skill={s}
            colored={coloredNames.has(s.name)}
            onToggle={onToggleSkill}
          />
        ))}
      </div>
      {/* Saat tak terlihat (tidak group-hover, tidak focus-visible,
          tidak userPaused) tombol tidak boleh mencegat klik di tepi
          kanan baris, jadi pointer-events mati; ketiga keadaan itu
          menghidupkannya kembali bersama tampilannya. */}
      <button
        type="button"
        aria-pressed={userPaused}
        aria-label={userPaused ? tMarquee("resumeAnimation") : tMarquee("pauseAnimation")}
        onClick={(e) => {
          const next = !userPaused;
          setUserPaused(next);
          // Resume eksplisit: menang atas hover/fokus sampai
          // pointer/fokus meninggalkan baris.
          setExplicitRun(!next);
          // Sama seperti SkillChip: klik pointer melepas fokus agar
          // focusPaused tidak menahan baris setelah resume; keyboard
          // (detail 0) mempertahankan fokus.
          if (e.detail > 0) e.currentTarget.blur();
        }}
        className={`absolute right-2 top-1/2 z-10 inline-flex h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 px-3 text-xs font-medium text-muted-foreground shadow-sm transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-70 [@media(hover:none)]:pointer-events-auto ${userPaused ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none group-hover:pointer-events-auto focus-visible:pointer-events-auto"}`}
      >
        {userPaused ? "▶" : "❚❚"}
      </button>
      <div className={`flex shrink-0 gap-2 ${cls}`} style={trackStyle} aria-hidden>
        {skills.map((s) => (
          <SkillChip
            key={`b-${s.name}`}
            skill={s}
            colored={coloredNames.has(s.name)}
            onToggle={onToggleSkill}
            tabIndex={-1}
          />
        ))}
      </div>
    </div>
  );
}

function CategoryCard({
  category,
  coloredNames,
  onToggleSkill,
}: {
  category: Category;
  coloredNames: ReadonlySet<string>;
  onToggleSkill?: (name: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/40 bg-card p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">{category.name}</h3>
        <span className="flex h-5 min-w-[20px] items-center justify-center rounded bg-muted px-1.5 text-[10px] font-bold text-muted-foreground">
          {category.skills.length}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {category.skills.map((skill) => {
          const Icon = skill.icon;
          const isColored = coloredNames.has(skill.name);
          const className = onToggleSkill
            ? "inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs text-foreground transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            : "inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs text-foreground transition-colors cursor-default";
          const content = (
            <>
              <Icon
                className="h-3 w-3 shrink-0"
                style={isColored ? { color: skill.color } : undefined}
                aria-hidden="true"
              />
              {skill.name}
            </>
          );
          if (onToggleSkill) {
            return (
              <button
                key={skill.name}
                type="button"
                aria-pressed={isColored}
                onClick={() => onToggleSkill(skill.name)}
                className={className}
              >
                {content}
              </button>
            );
          }
          return (
            <span key={skill.name} className={className}>
              {content}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function SkillsSection() {
  const t = useTranslations("home");
  const [expanded, setExpanded] = useState(false);
  const [coloredNames, setColoredNames] = useState<Set<string>>(() => new Set());
  const allColored = UNIQUE.every((s) => coloredNames.has(s.name));
  const toggleSkillColor = (name: string) => {
    setColoredNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  };

  return (
    <section className="flex flex-col gap-4 animate-in fade-in duration-200">
      {/* Header with toggle button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 flex-wrap">
          <h2 className="text-lg font-semibold text-foreground">{t("skillsTitle")}</h2>
          <span className="text-xs text-muted-foreground">
            ({t("skillsCount", { count: UNIQUE.length, cats: CATEGORIES.length })})
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() =>
              setColoredNames(
                allColored ? new Set<string>() : new Set(UNIQUE.map((s) => s.name)),
              )
            }
            aria-pressed={allColored}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              allColored
                ? "border-primary/50 bg-primary/10 text-primary hover:border-primary/70"
                : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary"
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            {t("brandColors")}
          </button>
          <button
            onClick={() => setExpanded((p) => !p)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {expanded ? t("showLess") : t("showAll")}
          </button>
        </div>
      </div>

      {/* 3-row marquee */}
      <div className="flex flex-col gap-2 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]">
        <MarqueeRow skills={row1} coloredNames={coloredNames} onToggleSkill={toggleSkillColor} />
        <MarqueeRow skills={row2} reverse coloredNames={coloredNames} onToggleSkill={toggleSkillColor} />
        <MarqueeRow skills={row3} coloredNames={coloredNames} onToggleSkill={toggleSkillColor} />
      </div>

      {/* Expandable grid — transisi grid-rows CSS */}
      <div
        className={`grid transition-all duration-250 ${expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="overflow-hidden" inert={!expanded}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((cat) => (
              <CategoryCard
                key={cat.name}
                category={cat}
                coloredNames={coloredNames}
                onToggleSkill={toggleSkillColor}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
