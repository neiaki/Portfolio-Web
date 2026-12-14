"use client";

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

const item: Variants = {
  // Label SENGAJA berbeda dari container ("show") — label yang sama membuat
  // propagasi varian induk me-reveal semua section saat mount, meniadakan
  // whileInView di bawah fold.
  revealHidden: { opacity: 0, y: 12 },
  revealed:   { opacity: 1, y: 0,  transition: { duration: 0.35, ease: [0.25, 0.1, 0.25, 1] as [number, number, number, number] } },
  exit:   { opacity: 0, transition: { duration: 0.1, ease: "easeIn" as const } },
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
  // Reveal saat masuk viewport (bukan saat mount) — animasi di bawah fold
  // tidak lagi terbuang sia-sia sebelum pengguna scroll ke sana.
  // Prop langsung (bukan variants): label varian dari komponen ini tidak
  // pernah diterapkan karena AnimatePresence induk memakai initial={false}.
  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-8% 0px" }}
      exit={{ opacity: 0, transition: { duration: 0.1, ease: "easeIn" as const } }}
      transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1] as [number, number, number, number] }}
      className={className}
    >
      {children}
    </m.div>
  );
}
