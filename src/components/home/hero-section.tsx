import { getTranslations } from "next-intl/server";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { SOCIAL_LINKS } from "@/lib/social-links";
import { Typewriter } from "@/components/home/typewriter";

// Toggle badge "Open to Work".
// NYALAKAN  -> const SHOW_OPEN_TO_WORK = true;
// MATIKAN   -> const SHOW_OPEN_TO_WORK = false;
const SHOW_OPEN_TO_WORK = true;

export async function HeroSection({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "home" });
  const roles: string[] = t.raw("roles") as string[];

  return (
    <section className="flex flex-col gap-5 py-6">
      {/* Avatar — visible only on mobile (sidebar shows it on desktop) */}
      <div className="flex lg:hidden hero-anim hero-anim-zoom">
        <div className="relative h-16 w-16">
          {/* Animated gradient ring */}
          <div className="absolute inset-0 rounded-full animate-spin-slow bg-gradient-to-tr from-primary via-transparent to-pink-400 p-[2px]">
            <div className="h-full w-full rounded-full bg-background" />
          </div>
          <Image
            src="/images/avatar.jpg"
            alt="Febiyanto Rizki Qurbandi"
            fill
            sizes="64px"
            className="rounded-full object-cover p-[3px]"
            // Tanpa `priority`: avatar hanya tampil di mobile (lg:hidden),
            // priority akan mem-preload-nya juga di desktop (mubazir).
            // LCP halaman adalah teks hero, bukan avatar 64px ini.
          />
        </div>
      </div>

      {/* Status badge "Open to Work" — tampil hanya jika SHOW_OPEN_TO_WORK aktif */}
      {SHOW_OPEN_TO_WORK && (
        <div className="hero-anim" style={{ "--hero-from": "translateY(-8px)" } as React.CSSProperties}>
          <span className="inline-flex items-center gap-2 rounded-full border border-green-500/30 bg-green-500/10 px-3 py-1 text-xs font-medium text-green-800 dark:text-green-400">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
            </span>
            {t("openToWork") as string}
          </span>
        </div>
      )}

      {/* Heading + typewriter */}
      <div className="flex flex-col gap-2 hero-anim" style={{ "--hero-delay": "80ms", "--hero-from": "translateY(20px)" } as React.CSSProperties}>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          {t("greeting")}
        </h1>
        <p className="text-xl text-muted-foreground min-h-[1.75rem]">
          {t("typingPrefix")}{" "}
          <span className="font-semibold text-foreground">
            <Typewriter roles={roles} />
          </span>
        </p>
      </div>

      {/* Description — elemen LCP: tanpa opacity-0 awal agar teks
          langsung terpaint SSR; animasi geser saja yang tersisa. */}
      <p className="text-sm text-muted-foreground leading-relaxed hero-anim" style={{ "--hero-delay": "150ms", "--hero-from": "translateY(10px)" } as React.CSSProperties}>
        {t("heroDesc")}
      </p>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-3 hero-anim" style={{ "--hero-delay": "220ms", "--hero-from": "translateY(10px)" } as React.CSSProperties}>
        <Link
          href="/project"
          className="inline-flex items-center rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          {t("viewProjects")}
        </Link>
        <a
          href="/blog"
          className="inline-flex items-center rounded-full border border-border px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          {t("viewBlog")}
        </a>
      </div>

      {/* Social links — staggered */}
      <div className="flex items-center gap-3 flex-wrap hero-anim" style={{ "--hero-delay": "300ms", "--hero-from": "translateY(10px)" } as React.CSSProperties}>
        <span className="text-sm text-muted-foreground">{t("findMeOn")}</span>
        {SOCIAL_LINKS.map(({ path, href, label }, i) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            style={{ "--hero-delay": `${350 + i * 60}ms`, "--hero-from": "scale(0.5)" } as React.CSSProperties}
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-all hover:border-primary/40 hover:text-foreground hover:scale-110 hero-anim"
            )}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
              <path d={path} />
            </svg>
          </a>
        ))}
      </div>
    </section>
  );
}
