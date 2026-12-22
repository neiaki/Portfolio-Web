"use client";

import { useEffect, useState } from "react";

// Island client kecil untuk efek mengetik hero: sisanya hero adalah
// server component. Logika sama persis dengan implementasi lama di
// hero-section (termasuk jalur reduced-motion: teks penuh, tanpa loop).
export function Typewriter({ roles }: { roles: string[] }) {
  const [roleIdx, setRoleIdx] = useState(0);
  const [displayed, setDisplayed] = useState(() => roles[0] ?? "");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    // Reduced-motion: tampilkan teks penuh, jangan loop mengetik/menghapus.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplayed(roles[0] ?? "");
      return;
    }
    const current = roles[roleIdx];
    let timeout: ReturnType<typeof setTimeout>;
    if (!deleting && displayed.length < current.length) {
      timeout = setTimeout(() => setDisplayed(current.slice(0, displayed.length + 1)), 80);
    } else if (!deleting && displayed.length === current.length) {
      timeout = setTimeout(() => setDeleting(true), 2000);
    } else if (deleting && displayed.length > 0) {
      timeout = setTimeout(() => setDisplayed(displayed.slice(0, -1)), 40);
    } else if (deleting && displayed.length === 0) {
      setDeleting(false);
      setRoleIdx((prev) => (prev + 1) % roles.length);
    }
    return () => clearTimeout(timeout);
  }, [displayed, deleting, roleIdx, roles]);

  // Animasi ketik + kursor disembunyikan dari screen reader (teks
  // parsial berganti tiap 40–80ms tidak terbaca); daftar role lengkap
  // dibaca sekali lewat teks sr-only di bawahnya.
  return (
    <>
      <span aria-hidden="true">
        {displayed}
        <span className="animate-[blink_1s_step-end_infinite] motion-reduce:hidden">|</span>
      </span>
      <span className="sr-only">{roles.join(", ")}</span>
    </>
  );
}
