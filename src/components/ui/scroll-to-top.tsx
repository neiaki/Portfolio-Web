"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "@/lib/i18n-client";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

export function ScrollToTop() {
  const t = useTranslations("common");
  const [visible, setVisible] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 300);
    window.addEventListener("scroll", onScroll, { passive: true });
    // Saat footer terlihat, FAB disembunyikan agar tidak menutupi baris ©.
    const footer = document.querySelector("footer");
    let io: IntersectionObserver | undefined;
    if (footer) {
      io = new IntersectionObserver(
        ([entry]) => setFooterVisible(entry?.isIntersecting ?? false),
        { threshold: 0 },
      );
      io.observe(footer);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      io?.disconnect();
    };
  }, []);

  const shown = visible && !footerVisible;

  return (
    <>
      <button
        tabIndex={shown ? 0 : -1}
        onClick={() =>
          window.scrollTo({
            top: 0,
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
              .matches
              ? "auto"
              : "smooth",
          })
        }
        aria-label={t("scrollToTop")}
        className={cn(
          // Di bawah lg ada bottom-nav mobile (≈65px) — FAB dinaikkan
          // agar tidak menumpuk label nav; di lg kembali ke bottom-6.
          "fixed bottom-24 right-6 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-background border border-border shadow-md text-foreground transition-[opacity,translate] duration-300 lg:bottom-6",
          shown ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 translate-y-4 pointer-events-none"
        )}
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </>
  );
}
