"use client";

import { useTranslations } from "@/lib/i18n-client";
import { useEffect } from "react";
import { MainLayout } from "@/components/layout/main-layout";

// Error boundary level locale: satu section yang throw tidak lagi
// meruntuhkan seluruh halaman menjadi layar error default Next.js.
export default function LocaleError({
  error,
  reset,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
}) {
  const t = useTranslations("common");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MainLayout>
      <div className="flex flex-col items-center gap-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-foreground">{t("error")}</h1>
        <p className="max-w-md text-sm text-muted-foreground">{t("errorDesc")}</p>
        <button
          type="button"
          onClick={() => (unstable_retry ?? reset)()}
          className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t("retry")}
        </button>
      </div>
    </MainLayout>
  );
}
