import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { MainLayout } from "@/components/layout/main-layout";
import { PrintButton } from "@/components/cv/print-button";
import {
  DocumentHeader,
  DocumentSection,
  EducationEntries,
  ExperienceEntries,
  SkillGroupList,
} from "@/components/document/document-sections";
import { DOCUMENT_SKILL_GROUPS, selectDocumentProjects } from "@/data/profile";
import { getCertificates, getProjects } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "document" });
  return pageMetadata(locale, "/cv", t("cvTitle"), t("cvDescription"));
}

export default async function CvPage({ params }: Props) {
  const { locale } = await params;
  const tHome = await getTranslations({ locale, namespace: "home" });
  const tDoc = await getTranslations({ locale, namespace: "document" });
  const tNav = await getTranslations({ locale, namespace: "nav" });
  const roles: string[] = tHome.raw("roles") as string[];

  const [rawProjects, allCertificates] = await Promise.all([getProjects(), getCertificates()]);
  const projects = selectDocumentProjects(rawProjects, 4);
  // CV dibatasi 12 sertifikat teratas agar muat tepat dua halaman cetak;
  // portfolio tetap menampilkan semua sertifikat.
  const certificates = allCertificates.slice(0, 12);

  return (
    <MainLayout>
      <div className="flex flex-col gap-4">
        <div className="print:hidden flex justify-end">
          <PrintButton label={tDoc("print")} />
        </div>

        <article className="document-sheet mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-xl border border-neutral-200 bg-white p-6 text-neutral-900 shadow-sm print:border-none print:shadow-none sm:p-8">
          <DocumentHeader roles={roles} />

          <DocumentSection title={tDoc("summary")}>
            <p className="text-sm leading-relaxed text-neutral-800">{tHome("heroDesc")}</p>
          </DocumentSection>

          <DocumentSection title={tHome("skillsTitle")}>
            <SkillGroupList groups={DOCUMENT_SKILL_GROUPS} />
          </DocumentSection>

          <DocumentSection title={tHome("experienceTitle")}>
            <ExperienceEntries locale={locale} presentLabel={tHome("presentLabel")} />
          </DocumentSection>

          <DocumentSection title={tHome("educationTitle")}>
            <EducationEntries locale={locale} presentLabel={tHome("presentLabel")} />
          </DocumentSection>

          {projects.length > 0 && (
            <DocumentSection title={tDoc("selectedProjects")}>
              <div className="flex flex-col gap-2.5">
                {projects.map((project) => (
                  <article key={project.id} className="document-entry flex flex-col gap-0.5">
                    <h3 className="text-sm font-semibold text-neutral-900">{project.title}</h3>
                    <p className="text-sm leading-relaxed text-neutral-800">
                      {locale === "en" && project.description_en
                        ? project.description_en
                        : project.description}
                    </p>
                    {project.tech_stack.length > 0 && (
                      <p className="text-xs text-neutral-600">{project.tech_stack.join(", ")}</p>
                    )}
                  </article>
                ))}
              </div>
            </DocumentSection>
          )}

          {certificates.length > 0 && (
            <DocumentSection title={tNav("certificates")}>
              <ul className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-neutral-800 sm:grid-cols-2">
                {certificates.map((cert) => (
                  <li key={cert.id} className="document-entry">
                    <span className="font-medium text-neutral-900">{cert.title}</span>
                    {" — "}
                    {cert.issuer}
                    {" · "}
                    {new Date(cert.issued_date).getFullYear()}
                  </li>
                ))}
              </ul>
            </DocumentSection>
          )}
        </article>
      </div>
    </MainLayout>
  );
}
