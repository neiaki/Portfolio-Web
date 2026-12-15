import { OG_SIZE, makeOgImage } from "@/lib/og-image";
import { notFound } from "next/navigation";
import { getProjectBySlug } from "@/lib/data";

export const runtime = "nodejs";
export const contentType = "image/png";
export const size = OG_SIZE;

type Props = { params: Promise<{ locale: string; slug: string }> };

export default async function Image({ params }: Props) {
  const { locale, slug } = await params;
  const project = await getProjectBySlug(slug);

  if (!project) notFound();

  // Fallback tanpa tech_stack mengikuti locale seperti kartu proyek:
  // EN memakai description_en bila tersedia, bukan description Indonesia.
  const subtitle = project.tech_stack?.length
    ? project.tech_stack.slice(0, 4).join(" · ")
    : locale === "en" && project.description_en
      ? project.description_en
      : project.description;

  return makeOgImage(project.title, subtitle, "#a6e3a1");
}
