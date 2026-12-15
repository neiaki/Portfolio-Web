"use client";
import { useTranslations } from "@/lib/i18n-client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

// Widget sidebar dimuat malas (chunk async): kode mereka tidak masuk
// JS awal. Fallback loading mempertahankan tinggi kartu final.
const ClockWidget = dynamic(() => import("@/components/widgets/clock-widget").then((m) => m.ClockWidget), { ssr: false, loading: () => <Skeleton className="h-28 w-full rounded-xl" /> });
const WeatherWidget = dynamic(() => import("@/components/widgets/weather-widget").then((m) => m.WeatherWidget), { ssr: false, loading: () => <Skeleton className="h-28 w-full rounded-xl" /> });
const SpotifyWidget = dynamic(() => import("@/components/widgets/spotify-widget").then((m) => m.SpotifyWidget), { ssr: false, loading: () => <Skeleton className="h-20 w-full rounded-xl" /> });
const NowReading = dynamic(() => import("@/components/widgets/now-reading").then((m) => m.NowReading), { ssr: false, loading: () => <Skeleton className="h-36 w-full rounded-xl" /> });
const RouterUsageWidget = dynamic(() => import("@/components/widgets/router-usage-widget").then((m) => m.RouterUsageWidget), { ssr: false, loading: () => <Skeleton className="h-44 w-full rounded-xl" /> });
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { Skeleton } from "@/components/ui/skeleton";

// Container parent hanya tampil di ≥lg (CSS), tapi komponen tetap mount & fetch
// meski display:none. Gate dengan matchMedia agar widget tidak fetch di mobile.
export function WidgetSidebar() {
  const tWidgets = useTranslations("sidebar");
  const [show, setShow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)"); // tailwind lg
    setShow(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setShow(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <aside aria-label={tWidgets("widgets")} className="flex h-full w-full flex-col gap-3 p-4 overflow-y-auto scrollbar-hide">
      {!show && (
        // data-widget-skeletons: disembunyikan oleh <noscript> di layout.tsx
        // — tanpa JS skeleton tidak akan pernah ter-flip ke widget dan
        // terlihat seperti loading rusak abadi; kolom kosong lebih jujur.
        <div data-widget-skeletons="" aria-hidden="true" className="flex flex-col gap-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      )}
      {show && (
        <>
          <ErrorBoundary><ClockWidget /></ErrorBoundary>
          <ErrorBoundary><WeatherWidget /></ErrorBoundary>
          <ErrorBoundary><SpotifyWidget /></ErrorBoundary>
          <ErrorBoundary><NowReading /></ErrorBoundary>
          <ErrorBoundary><RouterUsageWidget /></ErrorBoundary>
        </>
      )}
    </aside>
  );
}
