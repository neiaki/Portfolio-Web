import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { GraduationCap } from "lucide-react";

import { EDUCATION } from "@/data/profile";

function formatDate(date: string, locale = "en-US") {
  return new Date(date).toLocaleDateString(locale, {
    month: "short",
    year: "numeric",
  });
}

// RSC (seperti about-section): seksi ini murni presentasional, jadi
// judul + isi ikut HTML awal — terindeks crawler dan terlihat tanpa JS,
// tidak lagi lewat dynamic(ssr:false) + skeleton.
export async function EducationSection({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "home" });
  const localeTag = locale === "id" ? "id-ID" : "en-US";

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-foreground">{t("educationTitle")}</h2>
      <div className="flex flex-col gap-3">
        {EDUCATION.map((edu, i) => (
          <div
            key={i}
            className="flex gap-3 rounded-2xl border border-border/40 bg-card p-5"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white overflow-hidden">
              {edu.logo ? (
                <Image
                  src={edu.logo}
                  alt={edu.institution}
                  width={40}
                  height={40}
                  sizes="40px"
                  className="h-10 w-10 object-contain p-0.5"
                />
              ) : (
                <GraduationCap className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-sm text-foreground">
                {edu.degree}
              </span>
              <span className="text-xs text-primary">{edu.institution}</span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">
                  {formatDate(edu.startDate, localeTag)} — {edu.endDate ? formatDate(edu.endDate, localeTag) : t("presentLabel")}
                </span>
                {"gpa" in edu && edu.gpa && (
                  <span className="text-[10px] font-medium text-primary bg-primary/10 rounded px-1.5 py-0.5 [filter:brightness(0.82)] dark:[filter:none]">
                    GPA {edu.gpa}
                  </span>
                )}
              </div>
              {edu.description && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {locale === "id" ? edu.descriptionId : edu.description}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
