import { Badge } from "@/components/ui/badge";
import {
  SiArchlinuxIcon,
  SiHyprlandIcon,
  SiLinuxIcon,
  SiNextdotjsIcon,
  SiTailwindcssIcon,
  SiTypescriptIcon,
  type TagIconProps,
} from "@/components/blog/tag-icons";

// Logo + warna official per tag teknologi (hex mengikuti simpleicons,
// sama dengan data skills di home). Ikon digambar dari path data
// lokal (tag-icons.tsx) — mengimpor barrel react-icons/si di sini
// menarik seluruh set ikon (~198KB) ke halaman blog hanya untuk
// 6 ikon kecil. Next.js memakai currentColor seperti di skills:
// logonya hitam di mode terang / putih di gelap mengikuti tema.
const TAG_BRANDS: Record<
  string,
  { icon: (props: TagIconProps) => React.JSX.Element; color: string }
> = {
  "next.js": { icon: SiNextdotjsIcon, color: "currentColor" },
  typescript: { icon: SiTypescriptIcon, color: "#3178C6" },
  "tailwind css": { icon: SiTailwindcssIcon, color: "#06B6D4" },
  "arch linux": { icon: SiArchlinuxIcon, color: "#1793D1" },
  hyprland: { icon: SiHyprlandIcon, color: "#58E1FF" },
  linux: { icon: SiLinuxIcon, color: "#FCC624" },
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
