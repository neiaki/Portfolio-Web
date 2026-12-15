"use client";

import dynamic from "next/dynamic";

// Modal shortcut dimuat malas setelah hidrasi (pola sama dengan command
// palette): listener tombol "?" aktif setelah chunk tiba.
const ShortcutModalInner = dynamic(
  () => import("@/components/ui/shortcut-modal").then((m) => m.ShortcutModal),
  { ssr: false },
);

export function ShortcutModalLazy() {
  return <ShortcutModalInner />;
}
