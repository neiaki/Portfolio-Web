"use client";

import { useTranslations } from "@/lib/i18n-client";
import { Link } from "@/lib/i18n-client";

export function Footer() {
  const t = useTranslations("footer");

  // pb mobile dinaikkan sebesar tinggi fixed bottom-nav (58px) + safe-area
  // agar baris ©/Terms/Privacy tidak tertutup nav di dasar halaman panjang;
  // lg kembali ke py-4 normal.
  return (
    <footer className="print:hidden border-t border-border/30 px-6 pt-4 pb-[calc(74px+env(safe-area-inset-bottom))] lg:py-4">
      <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} Febiyanto Rizki Qurbandi. {t("allRights")}</span>
        <div className="flex items-center gap-3">
          <Link href="/terms" className="py-1 hover:text-foreground transition-colors">
            {t("terms")}
          </Link>
          <span className="opacity-40">·</span>
          <Link href="/privacy" className="py-1 hover:text-foreground transition-colors">
            {t("privacy")}
          </Link>
        </div>
      </div>
    </footer>
  );
}
