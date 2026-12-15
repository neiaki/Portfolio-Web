import { useEffect, useLayoutEffect } from "react";

// Simpan/restore posisi scroll lintas pindah bahasa: switcher kini
// navigasi dokumen penuh (mulai dari atas), jadi posisi baca akan
// hilang kecuali disimpan per-path tujuan dan dipulihkan sekali
// saat halaman tujuan terpasang.
const KEY_PREFIX = "scroll:";

export function saveScrollPosition(path: string) {
  try {
    sessionStorage.setItem(`${KEY_PREFIX}${path}`, String(window.scrollY));
  } catch {
    // sessionStorage tidak tersedia — navigasi tetap berjalan.
  }
}

export function restoreScrollPosition(path: string) {
  try {
    const saved = sessionStorage.getItem(`${KEY_PREFIX}${path}`);
    if (!saved) return;
    sessionStorage.removeItem(`${KEY_PREFIX}${path}`);
    const y = Number(saved);
    if (!Number.isFinite(y) || y <= 0) return;
    window.scrollTo(0, y);
    // Tinggi dokumen bisa belum final saat effect jalan (gambar/font
    // susulan) — sekali retry setelah frame berikutnya bila clamp.
    requestAnimationFrame(() => {
      if (window.scrollY < y) window.scrollTo(0, y);
    });
  } catch {
    // abaikan — posisi default browser tetap berlaku
  }
}

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

// Restore di layout-effect (sebelum paint pertama halaman tujuan)
// agar lompatan posisi tidak terlihat.
export function useRestoreScrollPosition(path: string) {
  useIsomorphicLayoutEffect(() => {
    restoreScrollPosition(path);
  }, [path]);
}
