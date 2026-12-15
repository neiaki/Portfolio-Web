"use client";

import { useLocale, useTranslations } from "@/lib/i18n-client";
import { usePathname } from "next/navigation";
import {
  saveScrollPosition,
  useRestoreScrollPosition,
} from "@/lib/scroll-position";

// Dua tautan locale sebagai <a> dokumen biasa: soft navigation
// router dari locale berprefix (ID) ke locale default (EN) membangun
// URL RSC /en/… yang kena redirect 307 (prefix as-needed) di prod
// lalu gagal (full-reload fallback). Tautan dokumen selalu benar
// di kedua arah — cookie NEXT_LOCALE disetel ke locale tujuan saat
// klik agar middleware tidak mengembalikan user ke locale lama.
export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const pathname = usePathname();

  // Cookie locale mengikuti tujuan (lihat blog switcher): klik tengah /
  // menu konteks juga harus menyetelnya, kalau tidak tab baru mental
  // kembali ke locale lama lewat middleware locale-detection.
  const rememberLocale =
    (loc: "en" | "id", target: string, saveScroll: boolean) => () => {
      document.cookie = `NEXT_LOCALE=${loc}; path=/; max-age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
      // Scroll hanya disimpan pada klik utama (hindari entri basi
      // dari auxclick/contextmenu yang dibatalkan).
      if (saveScroll) saveScrollPosition(target);
    };

  // Pulihkan posisi scroll yang disimpan sebelum pindah bahasa.
  useRestoreScrollPosition(pathname);

  const options = [
    { loc: "en" as const, label: "EN", name: "English" },
    { loc: "id" as const, label: "ID", name: "Bahasa Indonesia" },
  ];
  const currentName =
    options.find((o) => o.loc === locale)?.name ?? "English";

  // Pathname App Router menyertakan prefix locale bila ada — buang
  // untuk mendapatkan path dasar, lalu rakit URL target per locale.
  // Sufiks konten artikel /blog/<slug>/{en|id} juga dibuang: switcher
  // global mengganti bahasa UI (konten mengikuti UI target).
  const base =
    (pathname.replace(/^\/(en|id)(?=\/|$)/, "") || "/").replace(
      /^(\/blog\/[^/]+)\/(en|id)$/,
      "$1",
    );

  return (
    <div
      role="group"
      aria-label={`EN / ID — ${currentName} (${t("switchLanguage")})`}
      className="flex h-8 items-center gap-1 px-2 text-xs font-medium"
    >
      {options.map((o, i) => (
        <span key={o.loc} className="flex items-center gap-1">
          {i > 0 && <span className="text-muted-foreground/40">/</span>}
          {o.loc === locale ? (
            <span
              aria-current="true"
              aria-label={o.name}
              className="font-semibold text-foreground"
            >
              {o.label}
            </span>
          ) : (
            <a
              href={o.loc === "en" ? base : `/id${base}`}
              hrefLang={o.loc}
              aria-label={o.name}
              onClick={rememberLocale(o.loc, o.loc === "en" ? base : `/id${base}`, true)}
              onAuxClick={rememberLocale(o.loc, o.loc === "en" ? base : `/id${base}`, false)}
              onContextMenu={rememberLocale(o.loc, o.loc === "en" ? base : `/id${base}`, false)}
              className="inline-flex min-h-7 min-w-6 items-center justify-center px-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              {o.label}
            </a>
          )}
        </span>
      ))}
    </div>
  );
}
