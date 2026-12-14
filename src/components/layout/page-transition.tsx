"use client";

import { useEffect, useRef, useState } from "react";
import { m, AnimatePresence, type Variants } from "framer-motion";
import { usePathname } from "next/navigation";

const container: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.07, delayChildren: 0.05 },
  },
  // Exit instan — tidak ada stagger agar halaman baru langsung muncul tanpa jeda
  exit: {
    transition: { staggerChildren: 0 },
  },
};


// Module-level Set persists for the browser session — no stagger on return visits
const visited = new Set<string>();

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isFirstVisit = !visited.has(pathname);
  if (isFirstVisit) visited.add(pathname);

  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={pathname}
        variants={container}
        initial={isFirstVisit ? "hidden" : "show"}
        animate="show"
        exit="exit"
      >
        {children}
      </m.div>
    </AnimatePresence>
  );
}

export function FadeSection({ children, className }: { children: React.ReactNode; className?: string }) {
  // Reveal via IntersectionObserver + CSS transition — BUKAN framer-motion:
  // AnimatePresence induk (initial={false}) memblokir initial animation
  // semua descendant, sehingga whileInView framer tidak pernah menyembunyikan
  // section di bawah fold. Pendekatan ini deterministik di semua jalur.
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealed(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setRevealed(true);
          io.disconnect();
        }
      },
      { rootMargin: "-8% 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div
        ref={ref}
        data-fade-section=""
        className={`${className ?? ""} transition-all duration-[350ms] ease-out ${
          revealed ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        {children}
      </div>
      {/* Tanpa JS, section tetap terlihat (style hanya berlaku di noscript). */}
      <noscript>
        <style>{`[data-fade-section]{opacity:1 !important;transform:none !important}`}</style>
      </noscript>
    </>
  );
}
