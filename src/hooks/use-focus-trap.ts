"use client";

import { useEffect, type RefObject } from "react";

/**
 * Jaring fokus sederhana untuk overlay custom (palette/shortcut/lightbox):
 * - Fokus awal ke elemen pertama yang bisa difokus (atau selector khusus).
 * - Tab terjebak di dalam container selama aktif.
 * - Fokus dikembalikan ke elemen pemicu saat overlay tertutup.
 *
 * Untuk dialog baru, utamakan primitive Dialog (Radix/Base UI) yang sudah
 * menangani semua ini bawaan — hook ini untuk overlay custom yang ada.
 */
export function useFocusTrap(
  active: boolean,
  ref: RefObject<HTMLElement | null>,
  initialSelector?: string,
) {
  useEffect(() => {
    if (!active) return;
    const container = ref.current;
    if (!container) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusables = () =>
      Array.from(
        container.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );

    const initial =
      (initialSelector ? container.querySelector<HTMLElement>(initialSelector) : null) ??
      focusables()[0];
    initial?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    function onFocusIn(e: FocusEvent) {
      const target = e.target as HTMLElement | null;
      if (target && !container!.contains(target)) {
        focusables()[0]?.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
      previouslyFocused?.focus?.();
    };
  }, [active, ref, initialSelector]);
}
