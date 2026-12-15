"use client";

import { useEffect, useRef } from "react";

// Pola sama dengan ScrollProgress global: rAF-throttle + transform
// scaleX langsung ke DOM — tanpa setState per event scroll.
export function ReadingProgress() {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const article = document.querySelector("article");
    if (!article) return;

    let raf = 0;
    let scheduled = false;

    function update() {
      scheduled = false;
      const rect = article!.getBoundingClientRect();
      const articleTop = rect.top + window.scrollY;
      const articleH = article!.clientHeight;
      const scrolled = window.scrollY - articleTop;
      const pct = Math.min(100, Math.max(0, (scrolled / articleH) * 100));
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${pct / 100})`;
      }
    }

    function onScroll() {
      if (!scheduled) {
        scheduled = true;
        raf = requestAnimationFrame(update);
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={barRef}
      className="fixed top-[2px] left-0 z-[9998] h-[2px] w-full origin-left bg-purple-400/70 pointer-events-none"
      style={{ transform: "scaleX(0)" }}
    />
  );
}
