import type { IconType } from "react-icons";
import {
  SiNextdotjs,
  SiTypescript,
  SiTailwindcss,
  SiArchlinux,
  SiHyprland,
  SiLinux,
} from "react-icons/si";
import { Badge } from "@/components/ui/badge";

// Logo + warna official per tag teknologi (hex mengikuti simpleicons,
// sama dengan data skills di home). Next.js memakai currentColor
// seperti di skills: logonya hitam di mode terang / putih di gelap,
// mengikuti tema seperti pemakaian official-nya.
const TAG_BRANDS: Record<string, { icon: IconType; color: string }> = {
  "next.js": { icon: SiNextdotjs, color: "currentColor" },
  typescript: { icon: SiTypescript, color: "#3178C6" },
  "tailwind css": { icon: SiTailwindcss, color: "#06B6D4" },
  "arch linux": { icon: SiArchlinux, color: "#1793D1" },
  hyprland: { icon: SiHyprland, color: "#58E1FF" },
  linux: { icon: SiLinux, color: "#FCC624" },
};

export function TagBrandIcon({
  tag,
  className = "h-3 w-3",
}: {
  tag: string;
  className?: string;
}) {
  const brand = TAG_BRANDS[tag.trim().toLowerCase()];
  if (!brand) return null;
  const Icon = brand.icon;
  return <Icon className={className} style={{ color: brand.color }} aria-hidden />;
}

export function TagChip({
  tag,
  className,
}: {
  tag: string;
  className?: string;
}) {
  const brand = TAG_BRANDS[tag.trim().toLowerCase()];
  return (
    <Badge
      variant="outline"
      className={className}
      style={
        brand && brand.color !== "currentColor"
          ? { borderColor: `${brand.color}59` }
          : undefined
      }
    >
      <TagBrandIcon tag={tag} className="mr-1 h-3 w-3" />
      {tag}
    </Badge>
  );
}
