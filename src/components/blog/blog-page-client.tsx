"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "@/lib/i18n-client";
import { useRouter, usePathname } from "next/navigation";
import { useParams } from "next/navigation";
import { BlogList } from "@/components/blog/blog-list";
import { LocalBlogList } from "@/components/blog/local-blog-list";
import type { PostMeta } from "@/lib/blog";

type Source = "devto" | "medium" | "posts";

function Kbd({ children, active }: { children: React.ReactNode; active: boolean }) {
  return (
    <kbd className={`rounded px-1.5 py-0.5 text-[10px] font-bold ml-1.5 ${
      active
        ? "bg-background/20 text-background"
        : "bg-foreground/10 text-foreground/80 border border-border"
    }`}>
      {children}
    </kbd>
  );
}

const TABS: { id: Source; key: string; kbd: string }[] = [
  { id: "posts",  key: "posts",  kbd: "F" },
  { id: "devto",  key: "devto",  kbd: "G" },
  { id: "medium", key: "medium", kbd: "H" },
];

export function BlogPageClient({
  initialPosts,
  initialSource = "posts",
}: {
  initialPosts?: PostMeta[];
  initialSource?: Source;
}) {
  const t = useTranslations("blog");
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const locale = (params?.locale as string) ?? "en";

  // Tab awal dari server (prop searchParams) — hindari useSearchParams:
  // CSR bailout-nya memisahkan entry graph halaman ini dan menduplikasi
  // chunk modul bersama (~35KB gz) di /blog. State lokal + sinkron URL
  // saat klik memberi perilaku yang sama tanpa bailout.
  const [source, setSourceState] = useState<Source>(initialSource);

  // Deep-link/soft-nav yang mengubah ?source= dari luar (mis. palette)
  // tetap diikuti: prop berubah → state ikut.
  useEffect(() => {
    setSourceState(initialSource);
  }, [initialSource]);

  const setSource = (s: Source) => {
    setSourceState(s);
    const p = new URLSearchParams(window.location.search);
    if (s === "posts") {
      p.delete("source");
    } else {
      p.set("source", s);
    }
    const query = p.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  };

  // Roving tabindex (pola APG Tabs): hanya tab aktif yang masuk urutan Tab;
  // tombol panah/Home/End memindahkan fokus + aktivasi otomatis.
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next === null) return;
    e.preventDefault();
    setSource(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (localStorage.getItem("shortcutsDisabled") === "1") return;
      // Shortcut satu huruf hanya tanpa modifier — Ctrl/Cmd+F tetap milik
      // browser (find), bukan pindah tab.
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.target instanceof HTMLElement && e.target.isContentEditable) return;
      // e.key huruf kecil di layout normal ("f"), kapital hanya dengan
      // Shift — bandingkan lowercase agar "f" biasa juga bekerja.
      const key = e.key.toLowerCase();
      if (key === "f") setSource("posts");
      if (key === "g") setSource("devto");
      if (key === "h") setSource("medium");
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
      <div className="flex flex-col gap-8">
        {/* Judul rata tengah sesuai preferensi pemilik. */}
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <div className="flex justify-center">
          <div role="tablist" aria-label={t("title")} className="flex gap-1 rounded-full border border-border bg-card p-1">
            {TABS.map((tab, i) => (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[i] = el; }}
                id={`tab-${tab.id}`}
                role="tab"
                tabIndex={source === tab.id ? 0 : -1}
                aria-selected={source === tab.id}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setSource(tab.id)}
                onKeyDown={(e) => onTabKeyDown(e, i)}
                className={`flex items-center rounded-full px-5 py-1.5 text-sm font-medium transition-colors ${
                  source === tab.id
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t(tab.key as "posts" | "devto" | "medium")}
                <Kbd active={source === tab.id}>{tab.kbd}</Kbd>
              </button>
            ))}
          </div>
        </div>

        <div role="tabpanel" id={`panel-${source}`} aria-labelledby={`tab-${source}`}>
          {source === "posts" ? (
            <LocalBlogList locale={locale} initialPosts={initialPosts} />
          ) : (
            <BlogList source={source} />
          )}
        </div>
      </div>
  );
}
