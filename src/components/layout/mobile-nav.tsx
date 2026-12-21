"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "@/lib/i18n-client";
import { useTheme } from "@/lib/theme";

type ThemeMode = "dark" | "light";
import { Home, FolderOpen, Newspaper, Award, Coffee, Search, Moon, Sun, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { LanguageSwitcher } from "./language-switcher";

const NAV_ITEMS = [
  { href: "/",             labelKey: "home"         as const, icon: Home },
  { href: "/project",      labelKey: "project"      as const, icon: FolderOpen },
  { href: "/blog",         labelKey: "blog"         as const, icon: Newspaper },
  { href: "/tools",        labelKey: "tools"        as const, icon: BarChart3 },
  { href: "/certificates", labelKey: "certificates" as const, icon: Award },
  { href: "/donate",       labelKey: "donate"       as const, icon: Coffee },
];

function triggerSearch() {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
}

export function MobileNav() {
  const t = useTranslations("nav");
  const { mode, toggleMode } = useTheme();

  return (
    <header className="print:hidden sticky top-0 z-50 flex items-center justify-between border-b border-border bg-background/80 px-4 py-2.5 backdrop-blur-md lg:hidden">
      <Link href="/" className="flex min-h-10 items-center font-semibold text-sm text-foreground tracking-tight" aria-label="nateeki — home">nateeki</Link>

      <div className="flex items-center gap-0.5">
        <button
          onClick={triggerSearch}
          aria-label={t("search")}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <Search className="h-4 w-4" />
        </button>

        <LanguageSwitcher />

        <button
          role="switch"
          aria-checked={mode === "dark"}
          onClick={() => toggleMode()}
          aria-label={mode === "dark" ? t("lightMode") : t("darkMode")}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <Sun className="h-4 w-4 dark:hidden" />
          <Moon className="hidden h-4 w-4 dark:block" />
        </button>
      </div>
    </header>
  );
}

// Bottom tab bar — dirender SETELAH <main> di DOM (main-layout) agar urutan
// tab keyboard mengikuti urutan visual, meskipun posisinya fixed di bawah.
export function MobileBottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/") return /^\/(en|id)?$/.test(pathname);
    return pathname.includes(href);
  };

  return (
    <nav
      aria-label={t("mobileNavLabel")}
      className="print:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 backdrop-blur-md pb-safe lg:hidden"
    >
      <div className="flex">
        {NAV_ITEMS.map(({ href, labelKey, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors",
                active ? "bg-primary/10 text-primary" : "text-muted-foreground"
              )}
            >
              {active && (
                <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-primary" />
              )}
              <Icon
                className="h-5 w-5 transition-transform"
                style={{ transform: active ? "scale(1.1)" : "scale(1)" }}
                strokeWidth={active ? 2.2 : 1.8}
              />
              <span className="max-w-full truncate px-0.5">{t(labelKey)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
