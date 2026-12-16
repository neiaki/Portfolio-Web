import type { IconType } from "react-icons";
import { SiDocker, SiNextdotjs, SiTailwindcss } from "react-icons/si";

export interface TechBrand {
  icon: IconType;
  color: string;
}

// Fill resmi Simple Icons untuk nextdotjs adalah #000000 monokrom; currentColor
// adalah pemakaian varian monokrom resmi itu mengikuti preseden CURR di
// skills-section, agar logo terbaca di tema gelap maupun terang.
export function resolveTechBrand(tech: string): TechBrand | null {
  const normalized = tech.trim().toLowerCase();
  if (normalized.startsWith("next")) {
    return { icon: SiNextdotjs, color: "currentColor" };
  }
  if (normalized.includes("tailwind")) {
    return { icon: SiTailwindcss, color: "#06B6D4" };
  }
  if (normalized.includes("docker")) {
    return { icon: SiDocker, color: "#2496ED" };
  }
  return null;
}
