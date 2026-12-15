import { getTranslations } from "next-intl/server";
import { MainLayout } from "@/components/layout/main-layout";
import { ProjectList } from "@/components/project/project-list";
import { getProjects } from "@/lib/data";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "project" });
  return pageMetadata(locale, "/project", t("title"), locale === "id" ? "Proyek pilihan — aplikasi web, sistem informasi, dan 3D interaktif." : "Selected projects — web apps, information systems, and interactive 3D.");
}

export default async function ProjectPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "project" });
  const projects = await getProjects().catch(() => []);

  return (
    <MainLayout>
      <div className="flex flex-col gap-8">
        {/* Judul rata tengah sesuai preferensi pemilik. */}
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <ProjectList projects={projects} locale={locale} />
      </div>
    </MainLayout>
  );
}
