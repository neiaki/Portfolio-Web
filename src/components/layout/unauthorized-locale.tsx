"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Home } from "lucide-react";

// Pasangan locale dari unauthorized-root: terminal yang sama, tetapi
// dirender di dalam [locale]/layout (globals.css + html/body di sana)
// untuk unauthorized() yang dilempar dari segmen [locale]. Root-only
// terbukti ter-render tanpa CSS dan salah locale pada screenshot probe.
// Belum ada pemanggilan unauthorized() produksi sampai fitur auth dibuat.
const TERMINAL_LINES = [
  "$ whoami",
  "guest",
  "$ sudo open /requested-page",
  "sudo: authentication required",
  "$ echo $?",
  "401",
];

const i18n = {
  en: {
    title: "Unauthorized",
    desc: "This page requires sign-in permission. This site doesn't have a sign-in page yet, so there is nowhere to log in from here.",
    cta: "Back to Home",
  },
  id: {
    title: "Akses Ditolak",
    desc: "Halaman ini memerlukan izin masuk. Web ini belum menyediakan halaman login, jadi belum ada tempat untuk masuk dari sini.",
    cta: "Kembali ke Beranda",
  },
};

function TerminalLine({ text, delay }: { text: string; delay: number }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  if (!visible) return null;
  const isCmd = text.startsWith("$");
  return (
    <p className={`font-mono text-xs leading-relaxed ${isCmd ? "text-primary" : "text-muted-foreground"}`}>
      {text}
    </p>
  );
}

export function UnauthorizedLocale({ initialLocale }: { initialLocale?: "en" | "id" }) {
  const params = useParams();
  // initialLocale dari server wrapper (header) agar SSR /id langsung
  // berbahasa Indonesia — useParams baru terisi pasca-hidrasi di boundary ini.
  const locale = (((params?.locale as string) ?? initialLocale) === "id" ? "id" : "en") as "en" | "id";
  const t = i18n[locale];
  const [cursor, setCursor] = useState(true);

  useEffect(() => {
    const id = setInterval(() => setCursor((c) => !c), 530);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-8 px-4 text-center">
      {/* Glitch number */}
      <div className="relative select-none">
        <p className="text-[9rem] font-black leading-none text-foreground/5 sm:text-[11rem]">401</p>
        <p className="absolute inset-0 flex items-center justify-center text-[9rem] font-black leading-none text-primary/20 sm:text-[11rem] blur-sm">401</p>
        <p className="absolute inset-0 flex items-center justify-center text-[9rem] font-black leading-none text-foreground/[0.07] sm:text-[11rem]">401</p>
      </div>

      <div className="-mt-6 flex flex-col items-center gap-1">
        <h1 className="text-2xl font-bold text-foreground">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.desc}</p>
      </div>

      {/* Terminal */}
      <div className="w-full max-w-sm rounded-xl border border-border bg-card text-left overflow-hidden shadow-lg">
        <div className="flex items-center gap-1.5 border-b border-border px-4 py-2.5 bg-muted/40">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-green-500/70" />
          <span className="ml-2 text-[11px] text-muted-foreground font-mono">bash — 80×24</span>
        </div>
        <div className="flex flex-col gap-0.5 p-4">
          {TERMINAL_LINES.map((line, i) => (
            <TerminalLine key={i} text={line} delay={i * 180} />
          ))}
          <p className="font-mono text-xs text-primary mt-1">
            $ <span className={`inline-block w-2 h-3 bg-primary align-middle ${cursor ? "opacity-100" : "opacity-0"}`} />
          </p>
        </div>
      </div>

      <Link
        href={`/${locale}`}
        className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
      >
        <Home className="h-4 w-4" />
        {t.cta}
      </Link>
    </div>
  );
}
