"use client";

import { useState, useEffect } from "react";
import Link, { useLinkStatus } from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "@/lib/i18n-client";
import { useTheme } from "@/lib/theme";
import {
  Home,
  FolderOpen,
  Newspaper,
  Award,
  Coffee,
  Layers,
  BookOpen,
  Moon,
  Sun,
  ChevronRight,
  Languages,
  Search,
  LineChart,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { LanguageSwitcher } from "@/components/layout/language-switcher";

// Indikator pending per-tautan: titik pulse saat navigasi halaman itu
// belum selesai (route SSR lambat) — tanpa layout shift/flash skeleton.
function PendingDot() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary animate-pulse" aria-hidden />;
}

type NavItem = { href: string; labelKey: string; icon: LucideIcon; shortcut: string };
type NavGroup = { sectionLabel: string | null; items: NavItem[] };

const NAV_GROUPS: NavGroup[] = [
  {
    sectionLabel: null,
    items: [
      { href: "/",             labelKey: "home",         icon: Home,      shortcut: "1" },
      { href: "/project",      labelKey: "project",      icon: FolderOpen, shortcut: "2" },
      { href: "/blog",         labelKey: "blog",         icon: Newspaper,  shortcut: "3" },
      { href: "/certificates", labelKey: "certificates", icon: Award,      shortcut: "4" },
      { href: "/uses",         labelKey: "uses",         icon: Layers,      shortcut: "5" },
      { href: "/donate",       labelKey: "donate",       icon: Coffee,      shortcut: "6" },
      { href: "/books",        labelKey: "books",        icon: BookOpen,    shortcut: "7" },
    ],
  },
];

export function NavSidebar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const { mode, toggleMode } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const isDark = mode === "dark";

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "L") {
        e.preventDefault();
        toggleMode();
        return;
      }
      // Cmd/Ctrl+digit 1-6 adalah milik command palette: handler bubble
      // palette yang menutup palette lalu router.push(PAGES[idx].href).
      // Handler sidebar ini hanya mengklaim Books (href "/books") pada
      // indeksnya di NAV_GROUPS, dan hanya cabang itu yang dijalankan
      // pada fase capture agar Cmd+7 mendahului pemetaan indeks palette
      // (PAGES[6] masih changelog). Daftar PAGES palette belum memuat
      // Books karena file di components/ui tidak disentuh pada tugas ini;
      // digit 1-6 sengaja dibiarkan lolos tanpa preventDefault atau
      // stopPropagation dari sini.
      if (e.metaKey || e.ctrlKey) {
        const idx = parseInt(e.key, 10) - 1;
        const items = NAV_GROUPS.flatMap((group) => group.items);
        const item = idx >= 0 && idx < items.length ? items[idx] : undefined;
        if (item && item.href === "/books") {
          e.preventDefault();
          e.stopPropagation();
          router.push(item.href);
        }
      }
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [toggleMode, router]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname === "/id" || pathname === "/en";
    return pathname.includes(href);
  };

  return (
    <aside aria-label={t("sidebarLabel")} className="flex h-full w-52 flex-col py-6 px-3">
      {/* Profile */}
      <div className="flex flex-col items-center gap-1.5 px-2 mb-3">
        <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-full border-2 border-border/60 bg-muted">
          <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-foreground" aria-hidden>
            FR
          </span>
          <Image src="/images/avatar.jpg" alt="Febiyanto Rizki Qurbandi" fill sizes="72px" className="object-cover" />
        </div>
        <div className="text-center">
          <p className="font-semibold text-foreground text-[15px]">Febiyanto Rizki Qurbandi</p>
          <p className="text-xs text-muted-foreground mt-0.5">@nateeki</p>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label={t("mainNavigation")} className="flex flex-1 flex-col gap-1.5 overflow-y-auto scrollbar-hide">
        {NAV_GROUPS.map((group, idx) => (
          <div key={idx} className="flex flex-col gap-1.5">
            {group.sectionLabel && (
              <p className="px-3 pt-1 pb-0.5 text-[11px] font-medium text-muted-foreground uppercase tracking-widest">
                {group.sectionLabel}
              </p>
            )}
            {group.items.map(({ href, labelKey, icon: Icon, shortcut }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                title={`${t(labelKey as Parameters<typeof t>[0])} (⌘${shortcut})`}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  isActive(href)
                    ? "bg-secondary text-foreground font-medium"
                    : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{t(labelKey as Parameters<typeof t>[0])}</span>
                {isActive(href) ? (
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <kbd className="rounded border border-border bg-muted px-1 py-0.5 text-[10px] font-medium text-muted-foreground">
                    ⌘{shortcut}
                  </kbd>
                )}
                <PendingDot />
              </Link>
            ))}
          </div>
        ))}
      </nav>

      {/* Tools + Search — pinned below scrollable nav */}
      <div className="flex flex-col gap-3 mb-2">
        <Link
          href="/tools"
          aria-current={isActive("/tools") ? "page" : undefined}
          title={t("tools")}
          className={cn(
            "mx-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
            isActive("/tools")
              ? "bg-secondary text-foreground font-medium"
              : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
          )}
        >
          <LineChart className="h-4 w-4 shrink-0" />
          <span className="flex-1">{t("tools")}</span>
          {isActive("/tools") && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
          <PendingDot />
        </Link>

        <button
          onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }))}
          title="Command Palette (⌘K)"
          className="mx-1 flex items-center gap-1.5 rounded-lg border border-border/60 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="flex-1 text-left">{t("search")}</span>
          <kbd className="rounded bg-muted px-1 py-0.5 text-[10px]">⌘K</kbd>
        </button>
      </div>

      {/* Theming — pinned to bottom */}
      <div className="mt-2 flex flex-col gap-1">
        <div className="mb-2 h-px w-full bg-border" aria-hidden />
        <p className="px-3 pb-0.5 text-[11px] font-medium text-muted-foreground uppercase tracking-widest">
          {t("theming")}
        </p>
        <div className="flex items-center justify-between rounded-lg px-3 py-2">
          <div className="flex items-center gap-3">
            {isDark ? <Moon className="h-4 w-4 text-muted-foreground" /> : <Sun className="h-4 w-4 text-muted-foreground" />}
            <span id="theme-mode-label" className="text-sm text-muted-foreground">{isDark ? t("darkMode") : t("lightMode")}</span>
          </div>
          <button
            role="switch"
            suppressHydrationWarning
            aria-checked={isDark}
            aria-labelledby="theme-mode-label"
            title={isDark ? "Switch to Light (⌘⇧L)" : "Switch to Dark (⌘⇧L)"}
            onClick={() => toggleMode()}
            className={cn(
              "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent after:absolute after:-inset-x-1 after:-inset-y-1 after:content-['']",
              mounted && "transition-colors",
              isDark ? "bg-primary" : "bg-muted-foreground/30"
            )}
          >
            <span
              suppressHydrationWarning
              className={cn(
                "pointer-events-none inline-block h-4 w-4 rounded-full bg-background shadow-sm",
                mounted && "transition-transform",
                isDark ? "translate-x-4" : "translate-x-0"
              )}
            />
          </button>
        </div>
        <div className="flex items-center justify-between rounded-lg px-3 py-2">
          <div className="flex items-center gap-3">
            <Languages className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">{t("language")}</span>
          </div>
          <LanguageSwitcher />
        </div>
      </div>

    </aside>
  );
}
