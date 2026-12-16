import type { ReactNode } from "react";
import {
  DOCUMENT_IDENTITY,
  DOCUMENT_SOCIAL_LINKS,
  EDUCATION,
  EXPERIENCES,
} from "@/data/profile";
import type { SkillGroup } from "@/data/profile";

// Bagian-bagian dokumen yang dipakai bersama CV dan portfolio.
// Urutan dan teks dibuat runtut sebagai teks polos: tanpa styling pun
// dokumen tetap terbaca sebagai CV yang masuk akal.

// Tanggal "YYYY-MM" dari data profil selalu dilengkapi -01 agar tidak
// bergeser hari karena parsing UTC pada string bulan saja.
export function formatMonthYear(value: string, localeTag: string): string {
  return new Date(`${value}-01`).toLocaleDateString(localeTag, {
    month: "short",
    year: "numeric",
  });
}

export function localeTagFor(locale: string): string {
  return locale === "id" ? "id-ID" : "en-US";
}

export function DocumentSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="border-b border-neutral-300 pb-1 text-base font-bold text-neutral-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function DocumentHeader({ roles }: { roles: string[] }) {
  return (
    <header className="flex flex-col gap-1.5">
      <h1 className="text-2xl font-bold text-neutral-900">{DOCUMENT_IDENTITY.fullName}</h1>
      <p className="text-sm font-medium text-neutral-700">{roles.join(" · ")}</p>
      <p className="text-sm text-neutral-600">
        <a href={`mailto:${DOCUMENT_IDENTITY.email}`} className="underline-offset-2 hover:underline">
          {DOCUMENT_IDENTITY.email}
        </a>
        {" · "}
        {DOCUMENT_IDENTITY.location}
        {DOCUMENT_SOCIAL_LINKS.map((link) => (
          <span key={link.label}>
            {" · "}
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-2 hover:underline"
            >
              {link.href.replace(/^https?:\/\//, "")}
            </a>
          </span>
        ))}
      </p>
    </header>
  );
}

export function ExperienceEntries({ locale, presentLabel }: { locale: string; presentLabel: string }) {
  const localeTag = localeTagFor(locale);
  return (
    <div className="flex flex-col gap-3">
      {EXPERIENCES.map((exp) => (
        <article key={exp.company} className="document-entry flex flex-col gap-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-sm font-semibold text-neutral-900">
              {exp.position} — {exp.company}
            </h3>
            <span className="text-xs text-neutral-600">
              {formatMonthYear(exp.startDate, localeTag)} —{" "}
              {exp.endDate ? formatMonthYear(exp.endDate, localeTag) : presentLabel}
            </span>
          </div>
          <p className="text-xs text-neutral-600">{exp.location}</p>
          <ul className="list-disc pl-5 text-sm leading-relaxed text-neutral-800">
            {(locale === "id" ? exp.highlights : exp.highlightsEn).map((highlight) => (
              <li key={highlight}>{highlight}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

export function EducationEntries({ locale, presentLabel }: { locale: string; presentLabel: string }) {
  const localeTag = localeTagFor(locale);
  return (
    <div className="flex flex-col gap-3">
      {EDUCATION.map((edu) => (
        <article key={edu.institution} className="document-entry flex flex-col gap-0.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-sm font-semibold text-neutral-900">{edu.degree}</h3>
            <span className="text-xs text-neutral-600">
              {formatMonthYear(edu.startDate, localeTag)} —{" "}
              {edu.endDate ? formatMonthYear(edu.endDate, localeTag) : presentLabel}
            </span>
          </div>
          <p className="text-sm text-neutral-800">
            {edu.institution}
            {edu.gpa ? ` · GPA ${edu.gpa}` : ""}
          </p>
          <p className="text-sm leading-relaxed text-neutral-600">
            {locale === "id" ? edu.descriptionId : edu.description}
          </p>
        </article>
      ))}
    </div>
  );
}

export function SkillGroupList({ groups }: { groups: SkillGroup[] }) {
  return (
    <dl className="flex flex-col gap-1.5">
      {groups.map((group) => (
        <div key={group.name} className="flex flex-wrap gap-x-2 text-sm leading-relaxed">
          <dt className="font-semibold text-neutral-900">{group.name}:</dt>
          <dd className="text-neutral-800">{group.skills.join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
}
