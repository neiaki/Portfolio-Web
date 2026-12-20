// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  SiArchlinux,
  SiAstro,
  SiBlender,
  SiBun,
  SiCplusplus,
  SiCss,
  SiDart,
  SiDocker,
  SiDrizzle,
  SiExpress,
  SiFlutter,
  SiGo,
  SiGnubash,
  SiHtml5,
  SiHyprland,
  SiJavascript,
  SiKotlin,
  SiMdx,
  SiMongodb,
  SiMysql,
  SiNextdotjs,
  SiNodedotjs,
  SiOpenjdk,
  SiPhp,
  SiPostgresql,
  SiPrisma,
  SiPython,
  SiReact,
  SiRedis,
  SiRuby,
  SiRust,
  SiSass,
  SiShadcnui,
  SiSupabase,
  SiSvelte,
  SiSwift,
  SiTailwindcss,
  SiThreedotjs,
  SiTypescript,
  SiVuedotjs,
  SiZsh,
} from "react-icons/si";
import type { IconType } from "react-icons";
import { resolveTechBrand } from "@/lib/tech-brand";

// Tech live dari GET /api/projects plus varian seed dan bahasa GitHub umum.
// Warna adalah hex resmi Simple Icons; currentColor hanya untuk logo
// monokrom gelap resmi.
const CASES: Array<[string, IconType, string]> = [
  ["TypeScript", SiTypescript, "#3178C6"],
  ["JavaScript", SiJavascript, "#F7DF1E"],
  ["HTML", SiHtml5, "#E34F26"],
  ["HTML5", SiHtml5, "#E34F26"],
  ["CSS", SiCss, "#663399"],
  ["Dockerfile", SiDocker, "#2496ED"],
  ["Docker", SiDocker, "#2496ED"],
  ["Shell", SiGnubash, "#4EAA25"],
  ["Bash", SiGnubash, "#4EAA25"],
  ["Zsh", SiZsh, "#F15A24"],
  ["Next.js", SiNextdotjs, "currentColor"],
  ["Next.js 16", SiNextdotjs, "currentColor"],
  ["Tailwind CSS", SiTailwindcss, "#06B6D4"],
  ["Tailwind v4", SiTailwindcss, "#06B6D4"],
  ["React", SiReact, "#61DAFB"],
  ["Go", SiGo, "#00ADD8"],
  ["Python", SiPython, "#3776AB"],
  ["Supabase", SiSupabase, "#3FCF8E"],
  ["PostgreSQL", SiPostgresql, "#4169E1"],
  ["Postgres", SiPostgresql, "#4169E1"],
  ["Blender", SiBlender, "#E87D0D"],
  ["Arch Linux", SiArchlinux, "#1793D1"],
  ["Hyprland", SiHyprland, "#58E1FF"],
  ["Three.js", SiThreedotjs, "currentColor"],
  ["Bun", SiBun, "currentColor"],
  ["MDX", SiMdx, "currentColor"],
  ["Drizzle", SiDrizzle, "#C5F74F"],
  ["Drizzle ORM", SiDrizzle, "#C5F74F"],
  ["Prisma", SiPrisma, "currentColor"],
  ["Dart", SiDart, "#0175C2"],
  ["Flutter", SiFlutter, "#02569B"],
  ["Vue.js", SiVuedotjs, "#4FC08D"],
  ["Vue", SiVuedotjs, "#4FC08D"],
  ["Node.js", SiNodedotjs, "#5FA04E"],
  ["Node.js 20", SiNodedotjs, "#5FA04E"],
  ["Express", SiExpress, "currentColor"],
  ["PHP", SiPhp, "#777BB4"],
  ["Rust", SiRust, "currentColor"],
  ["Kotlin", SiKotlin, "#7F52FF"],
  ["Swift", SiSwift, "#F05138"],
  ["Java", SiOpenjdk, "currentColor"],
  ["MySQL", SiMysql, "#4479A1"],
  ["MongoDB", SiMongodb, "#47A248"],
  ["Redis", SiRedis, "#FF4438"],
  ["C++", SiCplusplus, "#00599C"],
  ["Ruby", SiRuby, "#CC342D"],
  ["Sass", SiSass, "#CC6699"],
  ["SCSS", SiSass, "#CC6699"],
  ["Astro", SiAstro, "#BC52EE"],
  ["Svelte", SiSvelte, "#FF3E00"],
  ["shadcn/ui", SiShadcnui, "currentColor"],
  ["shadcn", SiShadcnui, "currentColor"],
  ["  TypeScript  ", SiTypescript, "#3178C6"],
];

describe("resolveTechBrand", () => {
  it.each(CASES)("%s terpetakan ke ikon dan warna resmi", (tech, icon, color) => {
    expect(resolveTechBrand(tech)).toEqual({ icon, color });
  });

  // Fallback disengaja: tidak ada glyph SiCsharp terverifikasi di react-icons/si
  // terpasang, dan React Three Fiber adalah komposit di atas Three.js, bukan
  // mereknya sendiri. Keduanya tetap teks polos.
  it.each([["React Three Fiber"], ["C#"], ["SomeUnknownTech"]])(
    "%s tetap null (fallback teks polos)",
    (tech) => {
      expect(resolveTechBrand(tech)).toBeNull();
    },
  );
});
