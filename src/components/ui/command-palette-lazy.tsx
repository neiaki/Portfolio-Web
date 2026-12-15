"use client";

import dynamic from "next/dynamic";

// Palette (cmdk) dimuat malas setelah hidrasi: tidak dibutuhkan untuk
// paint pertama dan chunk-nya besar (~36KB gz). Dynamic import membuat
// satu chunk async bersama untuk semua entry — sekaligus menghilangkan
// salinan duplikatnya di halaman blog/uses. Shortcut keyboard palette
// aktif setelah chunk tiba (hitungan milidetik setelah hidrasi).
const CommandPaletteInner = dynamic(
  () => import("@/components/ui/command-palette").then((m) => m.CommandPalette),
  { ssr: false },
);

export function CommandPaletteLazy() {
  return <CommandPaletteInner />;
}
