"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "@/lib/i18n-client";
import { MapPin, Calendar, Clock, ChevronDown, ChevronUp } from "lucide-react";
import { EXPERIENCES } from "@/data/profile";
import type { Experience } from "@/data/profile";

function formatDate(date: string, locale = "en-US") {
  return new Date(date + "-01").toLocaleDateString(locale, {
    month: "short",
    year: "numeric",
  });
}

function getDuration(
  start: string,
  end: string | null,
  yr: string, yrs: string,
  mo: string, mos: string,
  lessThan: string,
): string {
  const startDate = new Date(start + "-01");
  const endDate = end ? new Date(end + "-01") : new Date();
  const totalMonths =
    (endDate.getFullYear() - startDate.getFullYear()) * 12 +
    (endDate.getMonth() - startDate.getMonth());
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years > 1 ? yrs : yr}`);
  if (months > 0) parts.push(`${months} ${months > 1 ? mos : mo}`);
  return parts.join(" ") || lessThan;
}

function ExperienceItem({ exp, index }: { exp: Experience; index: number }) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("home");
  // Tanggal mengikuti locale halaman (sebelumnya selalu en-US: singkatan
  // bulan Inggris tampil di /id).
  const locale = useLocale();
  const localeTag = locale === "id" ? "id-ID" : "en-US";
  const isCurrent = !exp.endDate;

  return (
    <div
      style={{ animationDelay: `${index * 80}ms` }}
      className="relative flex gap-4 pl-2 animate-in fade-in-0 slide-in-from-left-2 duration-400 [animation-fill-mode:backwards]"
    >
      {/* Timeline dot */}
      <div className="relative flex flex-col items-center">
        <div
          className={`relative z-10 mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 transition-colors ${
            isCurrent
              ? "border-primary bg-primary/30"
              : "border-muted-foreground/40 bg-background"
          }`}
        >
          {isCurrent && (
            <span className="absolute inset-0 rounded-full bg-primary/40 animate-ping" />
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-col gap-1.5 pb-7 flex-1 min-w-0">
        {/* Title */}
        <h3 className="font-semibold text-foreground leading-snug">
          {exp.company}{" "}
          <span className="text-muted-foreground font-normal">—{exp.position}</span>
        </h3>

        {/* Meta */}
        <div className="flex items-center gap-1 flex-wrap text-xs text-muted-foreground">
          <MapPin className="h-3 w-3 shrink-0" />
          <span>{exp.location}</span>
          <span className="mx-1 opacity-40">|</span>
          <Calendar className="h-3 w-3 shrink-0" />
          <span>
            {formatDate(exp.startDate, localeTag)} — {exp.endDate ? formatDate(exp.endDate, localeTag) : t("presentLabel")}
          </span>
        </div>

        {/* Duration badge */}
        <div className="flex items-center gap-1 w-fit rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] text-muted-foreground">
          <Clock className="h-3 w-3 shrink-0" />
          {getDuration(
            exp.startDate, exp.endDate,
            t("durationYear"), t("durationYears"),
            t("durationMonth"), t("durationMonths"),
            t("durationLessThan1Mo"),
          )}
        </div>

        {/* Highlights toggle */}
        <button
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={`exp-highlights-${index}`}
          className="flex items-center gap-1 w-fit min-h-6 text-[11px] text-muted-foreground hover:text-foreground transition-colors mt-0.5"
        >
          {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          {open ? t("hideHighlights") : t("showHighlights")} ({exp.highlights.length})
        </button>

        <div
          id={`exp-highlights-${index}`}
          className={`grid transition-all duration-200 ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
        >
          <div className="overflow-hidden" inert={!open} aria-hidden={!open}>
            <ul className="flex flex-col gap-1.5 mt-1">
            {(locale === "id" ? exp.highlights : exp.highlightsEn).map((h, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary/60" />
                {h}
              </li>
            ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ExperienceSection() {
  const t = useTranslations("home");

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-foreground">{t("experienceTitle")}</h2>

      {/* Timeline */}
      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-[13px] top-2 bottom-7 w-px bg-border" />

        <div className="flex flex-col">
          {EXPERIENCES.map((exp, i) => (
            <ExperienceItem key={i} exp={exp} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
