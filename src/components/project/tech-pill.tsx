import { resolveTechBrand } from "@/lib/tech-brand";

const TECH_COLORS: Record<string, string> = {
  "Next.js":      "bg-foreground/8 text-foreground",
  "TypeScript":   "bg-blue-500/10 text-blue-400",
  "React":        "bg-cyan-500/10 text-cyan-400",
  "Go":           "bg-sky-500/10 text-sky-400",
  "Python":       "bg-yellow-500/10 text-yellow-400",
  "Tailwind CSS": "bg-teal-500/10 text-teal-400",
  "Supabase":     "bg-emerald-500/10 text-emerald-400",
  "Docker":       "bg-blue-600/10 text-blue-400",
  "PostgreSQL":   "bg-indigo-500/10 text-indigo-400",
  "Blender":      "bg-orange-500/10 text-orange-400",
  "Arch Linux":   "bg-sky-400/10 text-sky-300",
  "Hyprland":     "bg-purple-500/10 text-purple-400",
};

export function TechBrandIcon({
  tech,
  className = "h-3 w-3 shrink-0",
}: {
  tech: string;
  className?: string;
}) {
  const brand = resolveTechBrand(tech);
  if (!brand) return null;
  const Icon = brand.icon;
  return <Icon className={className} style={{ color: brand.color }} aria-hidden="true" />;
}

export function TechPill({ tech }: { tech: string }) {
  const cls = TECH_COLORS[tech] ?? "bg-muted text-muted-foreground";
  const brand = resolveTechBrand(tech);
  // Latar brand memakai warna resmi pada alpha rendah lewat style inline,
  // hanya bila bukan currentColor (Next.js mengikuti warna teks pill).
  const style =
    brand && brand.color !== "currentColor"
      ? { backgroundColor: `${brand.color}1A` }
      : undefined;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}
      style={style}
    >
      <TechBrandIcon tech={tech} />
      {tech}
    </span>
  );
}
