"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "@/lib/i18n-client";
import { cn } from "@/lib/utils";
import type { Heading } from "@/lib/mdx-utils";

interface TableOfContentsProps {
  headings: Heading[];
  // Varian ringkas di dalam <details> mobile sudah punya label sendiri.
  hideLabel?: boolean;
}

export function TableOfContents({ headings, hideLabel = false }: TableOfContentsProps) {
  const t = useTranslations("blog");
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: "-20% 0% -75% 0%", threshold: 0 }
    );

    headings.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      {!hideLabel && (
        <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">
          {t("tocLabel")}
        </h2>
      )}
      {headings.map(({ id, text, level }) => (
        <a
          key={id}
          href={`#${id}`}
          className={cn(
            "text-xs leading-relaxed transition-colors hover:text-foreground",
            level === 3 ? "pl-3" : "",
            activeId === id ? "text-primary font-medium" : "text-muted-foreground"
          )}
          onClick={(e) => {
            e.preventDefault();
            document.getElementById(id)?.scrollIntoView({
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? "auto"
                : "smooth",
              block: "start",
            });
          }}
        >
          {text}
        </a>
      ))}
    </div>
  );
}

