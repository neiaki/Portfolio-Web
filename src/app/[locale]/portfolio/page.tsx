import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import Image from "next/image";
import { MainLayout } from "@/components/layout/main-layout";
import { PrintButton } from "@/components/cv/print-button";
import {
  DocumentHeader,
  DocumentSection,
  ExperienceEntries,
  SkillGroupList,
  localeTagFor,
} from "@/components/document/document-sections";
import {
  DOCUMENT_IDENTITY,
  DOCUMENT_SKILL_GROUPS,
  DOCUMENT_SOCIAL_LINKS,
  selectDocumentProjects,
} from "@/data/profile";
import { getCertificates, getProjects } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "document" });
  return pageMetadata(locale, "/portfolio", t("portfolioTitle"), t("portfolioDescription"));
}

export default async function PortfolioPage({ params }: Props) {
  const { locale } = await params;
  const tHome = await getTranslations({ locale, namespace: "home" });
  const tDoc = await getTranslations({ locale, namespace: "document" });
  const tNav = await getTranslations({ locale, namespace: "nav" });
  const roles: string[] = tHome.raw("roles") as string[];
  const localeTag = localeTagFor(locale);

  const [rawProjects, certificates] = await Promise.all([getProjects(), getCertificates()]);
  const projects = selectDocumentProjects(rawProjects, 6);

  return (
    <MainLayout>
      <div className="flex flex-col gap-4">
        <div className="print:hidden flex justify-end">
          <PrintButton label={tDoc("print")} />
        </div>

        <article className="document-sheet mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-xl border border-neutral-200 bg-white p-6 text-neutral-900 shadow-sm print:border-none print:shadow-none sm:p-8">
          <DocumentHeader roles={roles} />

          <DocumentSection title={tHome("aboutTitle")}>
            <p className="text-sm leading-relaxed text-neutral-800">{tHome("aboutDesc")}</p>
            <p className="text-sm leading-relaxed text-neutral-800">{tHome("heroDesc")}</p>
          </DocumentSection>

          <DocumentSection title={tHome("experienceTitle")}>
            <ExperienceEntries locale={locale} presentLabel={tHome("presentLabel")} />
          </DocumentSection>

          {projects.length > 0 && (
            <DocumentSection title={tDoc("selectedProjects")}>
              <div className="flex flex-col gap-5">
                {projects.map((project) => (
                  <article key={project.id} className="document-entry flex flex-col gap-2">
                    {project.thumbnail_url && (
                      <div className="document-thumb relative aspect-video overflow-hidden rounded-lg bg-neutral-100">
                        <Image
                          src={project.thumbnail_url}
                          alt={project.title}
                          fill
                          sizes="(max-width: 768px) 100vw, 768px"
                          className="object-cover object-top"
                        />
                      </div>
                    )}
                    <h3 className="text-base font-semibold text-neutral-900">{project.title}</h3>
                    <p className="text-sm leading-relaxed text-neutral-800">
                      {locale === "en" && project.description_en
                        ? project.description_en
                        : project.description}
                    </p>
                    {project.tech_stack.length > 0 && (
                      <p className="text-sm text-neutral-700">{project.tech_stack.join(", ")}</p>
                    )}
                    {(project.website_url || project.source_url) && (
                      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        {project.website_url && (
                          <a
                            href={project.website_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-neutral-900 underline-offset-2 hover:underline"
                          >
                            {tDoc("website")}: {project.website_url}
                          </a>
                        )}
                        {project.source_url && (
                          <a
                            href={project.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-neutral-900 underline-offset-2 hover:underline"
                          >
                            {tDoc("sourceCode")}: {project.source_url}
                          </a>
                        )}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </DocumentSection>
          )}

          <DocumentSection title={tHome("skillsTitle")}>
            <SkillGroupList groups={DOCUMENT_SKILL_GROUPS} />
          </DocumentSection>

          {certificates.length > 0 && (
            <DocumentSection title={tNav("certificates")}>
              <ul className="flex flex-col gap-1.5">
                {certificates.map((cert) => (
                  <li key={cert.id} className="document-entry flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span className="text-neutral-800">
                      <span className="font-medium text-neutral-900">{cert.title}</span>
                      {" — "}
                      {cert.issuer}
                    </span>
                    <span className="text-xs text-neutral-600">
                      {new Date(cert.issued_date).toLocaleDateString(localeTag, {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </DocumentSection>
          )}

          <DocumentSection title={tDoc("contact")}>
            <p className="text-sm leading-relaxed text-neutral-800">
              <a href={`mailto:${DOCUMENT_IDENTITY.email}`} className="font-medium text-neutral-900 underline-offset-2 hover:underline">
                {DOCUMENT_IDENTITY.email}
              </a>
              {" · "}
              {DOCUMENT_IDENTITY.location}
            </p>
            <ul className="flex flex-col gap-1 text-sm">
              {DOCUMENT_SOCIAL_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neutral-800 underline-offset-2 hover:underline"
                  >
                    {link.label}: {link.href.replace(/^https?:\/\//, "")}
                  </a>
                </li>
              ))}
            </ul>
          </DocumentSection>
        </article>
      </div>
    </MainLayout>
  );
}
