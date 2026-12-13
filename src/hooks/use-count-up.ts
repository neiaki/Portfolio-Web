"use client";

import { useEffect, useState } from "react";

/**
 * Hook count-up bersama (sebelumnya disalin di 4 widget dengan perilaku
 * sedikit berbeda). Menghormati prefers-reduced-motion: nilai langsung
 * ke target tanpa animasi. Selalu cancel rAF saat unmount/berubah.
 */
export function useCountUp(
  target: number,
  duration: number,
  active: boolean,
  decimals = 0,
) {
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!active) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, target, duration, decimals]);

  return val;
}
