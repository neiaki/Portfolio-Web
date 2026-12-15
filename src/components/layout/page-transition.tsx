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
  // Penanda JS berhasil boot: mematikan animasi failsafe FadeSection di
  // head layout (scroll-reveal normal tetap jalan untuk pembaca lambat).
  useEffect(() => {
    document.documentElement.classList.add("hydrated");
  }, []);
  // Baca Set di render, mutasi hanya di effect (client): mutasi saat
  // render bisa bocor lintas request di server dan meracuni render
  // yang dibuang React (concurrent) — kunjungan pertama tetap
  // terdeteksi dari pembacaan sebelum effect berjalan.
  const isFirstVisit = !visited.has(pathname);
  useEffect(() => {
    visited.add(pathname);
  }, [pathname]);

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

// Satu IntersectionObserver bersama untuk semua FadeSection (sebelumnya
// 10 observer terpisah). Callback per-elemen disimpan di Map module-level;
// entri dihapus begitu reveal terjadi atau komponen unmount.
const revealCallbacks = new Map<Element, () => void>();
let sharedObserver: IntersectionObserver | null = null;

function ensureRevealObserver(): IntersectionObserver | null {
  if (typeof window === "undefined") return null;
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const cb = revealCallbacks.get(entry.target);
          revealCallbacks.delete(entry.target);
          sharedObserver?.unobserve(entry.target);
          cb?.();
        }
      },
      { rootMargin: "-8% 0px", threshold: 0 },
    );
  }
  return sharedObserver;
}

export function FadeSection({
  children,
  className,
  initiallyVisible = false,
}: {
  children: React.ReactNode;
  className?: string;
  // Section above-the-fold (hero) harus terlihat sejak paint pertama:
  // opacity-0 + menunggu hydration akan menunda LCP. Pakai prop ini
  // untuk section pertama yang isinya konten LCP.
  initiallyVisible?: boolean;
}) {
  // Reveal via IntersectionObserver + CSS transition — BUKAN framer-motion:
  // AnimatePresence induk (initial={false}) memblokir initial animation
  // semua descendant, sehingga whileInView framer tidak pernah menyembunyikan
  // section di bawah fold. Pendekatan ini deterministik di semua jalur.
  // Fallback no-JS ([data-fade-section] dipaksa terlihat) tinggal SEKALI di
  // <head> layout.tsx, bukan per-instans. Failsafe boot-gagal (JS aktif tapi
  // hidrasi mati) ditangani animasi CSS 6 detik di <style> head layout.tsx.
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(initiallyVisible);

  useEffect(() => {
    const el = ref.current;
    if (!el || initiallyVisible) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealed(true);
      return;
    }
    const io = ensureRevealObserver() ?? new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setRevealed(true);
      },
      { rootMargin: "-8% 0px", threshold: 0 },
    );
    revealCallbacks.set(el, () => setRevealed(true));
    io.observe(el);
    return () => {
      revealCallbacks.delete(el);
      io.unobserve(el);
    };
  }, [initiallyVisible]);

  return (
    <div
      ref={ref}
      data-fade-section=""
      className={`${className ?? ""} transition-[opacity,translate] duration-[350ms] ease-out ${
        revealed ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
      }`}
    >
      {children}
    </div>
  );
}
