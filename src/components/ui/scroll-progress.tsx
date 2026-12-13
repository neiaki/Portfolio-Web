"use client";

import { useEffect, useRef } from "react";

// Bar progres scroll berbasis transform (scaleX) yang ditulis langsung ke
// DOM lewat rAF — tanpa setState per event scroll dan tanpa animasi width
// (properti layout). transform-origin kiri agar tumbuh dari tepi kiri.
export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let scheduled = false;

    function update() {
      scheduled = false;
      const el = document.documentElement;
      const scrolled = el.scrollTop || document.body.scrollTop;
      const total = el.scrollHeight - el.clientHeight;
      const ratio = total > 0 ? Math.min(1, Math.max(0, scrolled / total)) : 0;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio})`;
      }
    }

    function onScroll() {
      if (!scheduled) {
        scheduled = true;
        frame = requestAnimationFrame(update);
      }
    }

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="fixed top-0 left-0 z-[9999] h-[2px] w-full bg-transparent pointer-events-none">
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-primary"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}
