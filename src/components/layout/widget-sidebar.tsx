"use client";
import { useTranslations } from "next-intl";

import { useEffect, useState } from "react";
import { ClockWidget } from "@/components/widgets/clock-widget";
import { WeatherWidget } from "@/components/widgets/weather-widget";
import { SpotifyWidget } from "@/components/widgets/spotify-widget";
import { NowReading } from "@/components/widgets/now-reading";
import { RouterUsageWidget } from "@/components/widgets/router-usage-widget";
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
