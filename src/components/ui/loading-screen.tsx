"use client";

import { useEffect, useState } from "react";
// Tanpa framer-motion: loader adalah satu-satunya konsumen framer di
// root layout dan memicu chunk ganda di halaman blog — animasinya
// murni CSS + state React, reduced-motion ditangani kill-switch CSS
// global dan deteksi di effect bawah.

const LINES = [
  { text: "$ boot nateeki.dev", delay: 0 },
  { text: "  → loading modules...", delay: 50 },
  { text: "  → mounting filesystem...", delay: 100 },
  { text: "  → starting services...", delay: 150 },
  { text: "  ✓ ready", delay: 200 },
];

const LINES_ID = [
  { text: "$ boot nateeki.dev", delay: 0 },
  { text: "  → memuat modul...", delay: 50 },
  { text: "  → memasang sistem berkas...", delay: 100 },
  { text: "  → memulai layanan...", delay: 150 },
  { text: "  ✓ siap", delay: 200 },
];

function TerminalLine({ text, delay }: { text: string; delay: number }) {
  const isCmd  = text.startsWith("$");
  const isOk   = text.includes("✓");
  const isStep = text.startsWith("  →");

  // Animasi CSS (bukan state JS): baris muncul sejak paint pertama,
  // sebelum hidrasi — tidak ada lagi kartu loader kosong sesaat.
  return (
    <p
      className={`font-mono text-xs leading-relaxed [animation-fill-mode:backwards] animate-in fade-in-0 slide-in-from-left-1 duration-200 ${
        isCmd  ? "text-primary font-semibold" :
        isOk   ? "text-green-400" :
        isStep ? "text-muted-foreground" :
                 "text-foreground"
      }`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {text}
    </p>
  );
}

// Terminal selalu di-render dari SSR agar ada di HTML dari byte pertama.
// Blocking script di <head> menambah class "was-booted" ke <html> ketika
// sessionStorage.__booted sudah di-set → CSS [data-loader]{display:none} langsung
// menyembunyikannya sebelum browser paint, tanpa menunggu React hydrate.
export function LoadingScreen({ locale = "en" }: { locale?: "en" | "id" }) {
  // TIDAK boleh useTranslations di sini: komponen ini dirender root layout
  // di LUAR NextIntlClientProvider (provider ada di [locale]/layout) —
  // hook akan throw di SSR dan meruntuhkan semua halaman. Locale diteruskan
  // sebagai prop dari root layout yang membacanya dari header.
  const loadingLabel = locale === "id" ? "Memuat" : "Loading";
  const [active, setActive]   = useState(true); // true = terminal ada di SSR HTML
  const [progress, setProgress] = useState(0);
  const [done, setDone]         = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // Sudah pernah boot → sembunyikan terminal (CSS sudah handle sebelum ini)
    if (sessionStorage.getItem("__booted")) {
      setActive(false);
      return;
    }

    // Reduced-motion: loader dilewati sepenuhnya (bukan dipercepat).
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sessionStorage.setItem("__booted", "1");
      document.documentElement.classList.add("hero-ready");
      setActive(false);
      return;
    }

    sessionStorage.setItem("__booted", "1");

    // Timeline singkat maks 400ms (sebelumnya 3 detik — membunuh LCP
    // kunjungan pertama). Progress mengikuti waktu nyata, bukan ditahan.
    // Klik / Escape melewati loader kapan pun.
    const TOTAL_MS = 400;
    const start = Date.now();
    let finished = false;

    let exitTimer: number | undefined;
    let gateTimer: number | undefined;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearInterval(tick);
      setProgress(100);
      // Gerbang animasi hero dibuka ~120ms memasuki fade-out: beat
      // pertama entrance tidak lagi tertutup overlay yang baru mulai
      // memudar. Kunjungan ulang: theme-init.js sudah menyetel
      // hero-ready sebelum paint.
      gateTimer = window.setTimeout(
        () => document.documentElement.classList.add("hero-ready"),
        120,
      );
      setLeaving(true);
      exitTimer = window.setTimeout(() => setDone(true), 250);
    };

    const tick = setInterval(() => {
      const elapsed = Date.now() - start;
      setProgress(Math.min(100, Math.round((elapsed / TOTAL_MS) * 100)));
      if (elapsed >= TOTAL_MS) finish();
    }, 40);

    const skip = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    const skipClick = () => finish();
    window.addEventListener("keydown", skip);
    window.addEventListener("click", skipClick);

    return () => {
      clearInterval(tick);
      if (exitTimer !== undefined) window.clearTimeout(exitTimer);
      if (gateTimer !== undefined) window.clearTimeout(gateTimer);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("click", skipClick);
    };
  }, []);

  return (
    <>
      {active && !done && (
        <div
          data-loader
          className={`fixed inset-0 z-[99999] flex items-center justify-center bg-background transition-opacity duration-250 ease-out ${
            leaving ? "opacity-0" : "opacity-100"
          }`}
        >
          <div className="absolute inset-0 dot-bg opacity-40" />

          <div className="animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 duration-400 relative w-full max-w-sm rounded-xl border border-border bg-card shadow-2xl overflow-hidden">
              <div className="flex items-center gap-1.5 border-b border-border px-4 py-2.5 bg-muted/40">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-green-500/70" />
                <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                  bash — nateeki
                </span>
              </div>

              <div className="flex flex-col gap-1.5 p-5">
                {(locale === "id" ? LINES_ID : LINES).map((l) => (
                  <TerminalLine key={l.text} text={l.text} delay={l.delay} />
                ))}

                <div className="mt-3 flex flex-col gap-1.5">
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                    aria-label={loadingLabel}
                    className="h-1 w-full rounded-full bg-muted overflow-hidden"
                  >
                    <div className="loader-bar-sync h-full w-full rounded-full bg-primary" />
                  </div>
                  <p
                    aria-hidden="true"
                    className="loader-progress-sync text-right font-mono text-[10px] text-muted-foreground"
                  />
                </div>
              </div>
          </div>
        </div>
      )}
    </>
  );
}
