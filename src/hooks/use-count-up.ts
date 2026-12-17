"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Hook count-up bersama (sebelumnya disalin di 4 widget dengan perilaku
 * sedikit berbeda). Menghormati prefers-reduced-motion: nilai langsung
 * ke target tanpa animasi. Selalu cancel rAF saat unmount/berubah.
 *
 * runKey opsional: bila berubah selama active, animasi mulai lagi dari 0
 * walau target tetap (mis. pathname berganti pada widget sidebar yang
 * persisten). Pemakai lama yang tidak mengisi runKey tidak berubah perilakunya.
 *
 * animateOnce opsional (default false, perilaku persis seperti sebelumnya
 * termasuk replay dari 0 untuk pemakai runKey): animasi hanya berjalan
 * sekali, yaitu animasi pertama berjalan normal dari 0 ke target.
 * Sesudah animasi pertama selesai, setiap perubahan target atau runKey
 * langsung menaruh nilai akhir tanpa rAF dan tanpa kembali ke 0.
 * Jadi pada pemuatan pertama angka bergerak, sedangkan navigasi atau
 * perubahan data sesudahnya langsung menampilkan nilai akhir.
 * Status selesai disimpan di ref dan hanya diset saat animasi mencapai
 * target, bukan saat efek mulai, agar efek ganda StrictMode yang
 * dibatalkan sebelum selesai tidak mematikan animasi pertama.
 */
export function useCountUp(
  target: number,
  duration: number,
  active: boolean,
  decimals = 0,
  runKey?: string | number | null,
  animateOnce = false,
) {
  const [val, setVal] = useState(0);
  const hasCompletedRef = useRef(false);

  useEffect(() => {
    if (!active) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVal(target);
      hasCompletedRef.current = true;
      return;
    }

    if (animateOnce && hasCompletedRef.current) {
      setVal(target);
      return;
    }

    setVal(0);
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - (1 - t) ** 3;
      setVal(
        decimals > 0
          ? parseFloat((eased * target).toFixed(decimals))
          : Math.round(eased * target),
      );
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setVal(target);
        hasCompletedRef.current = true;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, target, duration, decimals, runKey, animateOnce]);

  return val;
}
