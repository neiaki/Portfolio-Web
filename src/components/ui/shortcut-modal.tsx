"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { X } from "lucide-react";

const SHORTCUTS = [
  { group: "Navigation",
    items: [
      { keys: ["⌘", "1"], desc: "Home" },
      { keys: ["⌘", "2"], desc: "Projects" },
      { keys: ["⌘", "3"], desc: "Blog" },
      { keys: ["⌘", "4"], desc: "Certificates" },
      { keys: ["⌘", "5"], desc: "Uses" },
      { keys: ["⌘", "6"], desc: "Donate" },
    ],
  },
  { group: "Global",
    items: [
      { keys: ["⌘", "K"], desc: "Command Palette" },
      { keys: ["⌘", "⇧", "L"], desc: "Toggle Dark / Light mode" },
      { keys: ["/"], desc: "Pick a theme" },
      { keys: ["?"], desc: "Show keyboard shortcuts" },
      { keys: ["Esc"], desc: "Close modal / palette" },
    ],
  },
  { group: "Scrolling",
    items: [
      { keys: ["j"], desc: "Scroll down" },
      { keys: ["k"], desc: "Scroll up" },
    ],
  },
  { group: "Blog",
    items: [
      { keys: ["F"], desc: "Posts tab" },
      { keys: ["G"], desc: "Dev.to tab" },
      { keys: ["H"], desc: "Medium tab" },
      { keys: ["←", "→"], desc: "Previous / Next screenshot" },
    ],
  },
];

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-foreground min-w-[20px]">
      {children}
    </kbd>
  );
}

export function ShortcutModal() {
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, panelRef);
  const [shortcutsDisabled, setShortcutsDisabled] = useState(false);

  useEffect(() => {
    if (open) setShortcutsDisabled(localStorage.getItem("shortcutsDisabled") === "1");
  }, [open]);

  const toggleShortcuts = () => {
    const next = !shortcutsDisabled;
    setShortcutsDisabled(next);
    if (next) localStorage.setItem("shortcutsDisabled", "1");
    else localStorage.removeItem("shortcutsDisabled");
  };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      const editable = (e.target as HTMLElement)?.isContentEditable;
      if (tag === "input" || tag === "textarea" || tag === "select" || editable) return;

      if (e.key === "?") setOpen((o) => !o);
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
      onClick={() => setOpen(false)}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={tCommon("keyboardShortcuts")}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="font-semibold text-foreground text-sm">Keyboard Shortcuts</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Press <Kbd>?</Kbd> anytime to toggle</p>
          </div>
          <button
            onClick={() => setOpen(false)}
            aria-label={tCommon("close")}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Shortcut groups */}
        <div className="grid grid-cols-2 gap-0 divide-x divide-border max-h-[60vh] overflow-y-auto">
          {SHORTCUTS.map((group) => (
            <div key={group.group} className="flex flex-col gap-1 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">
                {group.group}
              </p>
              {group.items.map((item) => (
                <div key={item.desc} className="flex items-center justify-between gap-3 py-0.5">
                  <span className="text-xs text-muted-foreground">{item.desc}</span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {item.keys.map((k, i) => <Kbd key={i}>{k}</Kbd>)}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between border-t border-border px-5 py-3">
          <span id="shortcuts-toggle-label" className="text-xs text-muted-foreground">{tCommon("keyboardShortcuts")}</span>
          <button
            type="button"
            onClick={toggleShortcuts}
            role="switch"
            aria-checked={!shortcutsDisabled}
            aria-labelledby="shortcuts-toggle-label"
            className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
              shortcutsDisabled ? "justify-start border-border bg-muted" : "justify-end border-primary bg-primary"
            }`}
          >
            <span className="h-4 w-4 rounded-full bg-background shadow-sm" />
          </button>
        </div>
      </div>
    </div>
  );
}
