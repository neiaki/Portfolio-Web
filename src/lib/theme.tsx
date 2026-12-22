"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { DEFAULT_THEME_ID, getTheme, THEMES } from "@/lib/themes";

type ThemeId = string;
type ThemeMode = "dark" | "light";

interface ThemeContextValue {
  /** ID tema aktif, mis. "catppuccin-mocha". */
  theme: ThemeId;
  /** "dark" | "light" — basis tema aktif. */
  mode: ThemeMode;
  setTheme: (id: ThemeId) => void;
  /** Toggle hanya basis dark/light, pertahankan palet tema terdekat. */
  toggleMode: () => void;
  themes: typeof THEMES;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME_ID,
  mode: "dark",
  setTheme: () => {},
  toggleMode: () => {},
  themes: THEMES,
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

function readStoredTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME_ID;
  try {
    const id = localStorage.getItem("theme");
    return getTheme(id ?? "").id;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

let themeFadeTimer: number | undefined;

function applyTheme(id: ThemeId, animate = true) {
  const def = getTheme(id);
  const root = document.documentElement;
  // Fade singkat saat ganti tema — hanya pada pergantian eksplisit,
  // bukan sinkronisasi awal dari storage. Timer sebelumnya dibatalkan
  // agar toggle cepat beruntun tidak terpotong di tengah.
  // Reduced-motion: tanpa fade. Kelas theme-switching membawa transisi
  // 0.25s !important yang menimpa kill-switch reduced-motion di globals.css.
  if (animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("theme-switching");
    if (themeFadeTimer !== undefined) window.clearTimeout(themeFadeTimer);
    themeFadeTimer = window.setTimeout(
      () => root.classList.remove("theme-switching"),
      350,
    );
  }
  root.setAttribute("data-theme", def.id);
  root.classList.toggle("dark", def.mode === "dark");
  root.classList.toggle("light", def.mode === "light");
  root.style.colorScheme = def.mode;
  try {
    localStorage.setItem("theme", def.id);
  } catch {}
}

export function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME_ID);

  // Render awal harus sama dengan SSR. Tema tersimpan baru disinkronkan
  // setelah hydration; script di layout sudah mencegah flash warna.
  useEffect(() => {
    const storedTheme = readStoredTheme();
    applyTheme(storedTheme, false);
    setThemeState(storedTheme);
  }, []);

  const setTheme = useCallback((id: ThemeId) => {
    applyTheme(id);
    setThemeState(id);
  }, []);

  const toggleMode = useCallback(() => {
    // Hitung dari state saat ini di luar updater: updater React harus
    // murni (StrictMode bisa memanggilnya dua kali) — efek samping
    // DOM tidak boleh di dalamnya.
    const def = getTheme(theme);
    const want: ThemeMode = def.mode === "dark" ? "light" : "dark";

    // 1. Gunakan pasangan eksplisit jika ada.
    if (def.pair) {
      const paired = getTheme(def.pair);
      if (paired.mode === want) {
        applyTheme(paired.id);
        setThemeState(paired.id);
        return;
      }
    }

    // 2. Fallback: cari tema berlawanan dengan prefix yang mirip.
    const base = theme.replace(/-(dark|light|mocha|latte|night|day)$/i, "");
    const alt =
      THEMES.find((t) => t.id !== theme && t.mode === want && t.id.startsWith(base)) ??
      THEMES.find((t) => t.mode === want) ??
      THEMES[0];
    applyTheme(alt.id);
    setThemeState(alt.id);
  }, [theme]);

  const def = getTheme(theme);

  return (
    <ThemeContext.Provider
      value={{ theme, mode: def.mode, setTheme, toggleMode, themes: THEMES }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
