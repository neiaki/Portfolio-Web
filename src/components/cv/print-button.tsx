"use client";

import { Printer } from "lucide-react";

// Tombol cetak hanya untuk layar: saat dialog cetak/PDF terbuka, tombol ini
// ikut hilang dari dokumen sehingga hasil akhir bersih dari chrome halaman.
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print:hidden inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-transform hover:scale-[1.02]"
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );
}
