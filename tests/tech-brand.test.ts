import { describe, expect, it } from "vitest";
import { SiDocker, SiNextdotjs, SiTailwindcss } from "react-icons/si";
import { resolveTechBrand } from "@/lib/tech-brand";

describe("resolveTechBrand", () => {
  it.each([["Next.js"], ["Next.js 16"]])("%s terpetakan ke SiNextdotjs currentColor", (tech) => {
    expect(resolveTechBrand(tech)).toEqual({ icon: SiNextdotjs, color: "currentColor" });
  });

  it.each([["Tailwind CSS"], ["Tailwind v4"]])("%s terpetakan ke SiTailwindcss #06B6D4", (tech) => {
    expect(resolveTechBrand(tech)).toEqual({ icon: SiTailwindcss, color: "#06B6D4" });
  });

  it.each([["Docker"], ["Dockerfile"]])("%s terpetakan ke SiDocker #2496ED", (tech) => {
    expect(resolveTechBrand(tech)).toEqual({ icon: SiDocker, color: "#2496ED" });
  });

  it.each([["TypeScript"], ["HTML"], ["CSS"]])("%s tidak terpetakan ke merek resmi", (tech) => {
    expect(resolveTechBrand(tech)).toBeNull();
  });
});
