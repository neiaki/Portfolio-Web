"use client";

import { fetchJson } from "@/lib/fetch-json";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCountUp } from "@/hooks/use-count-up";
import { useTranslations } from "@/lib/i18n-client";
import { Cloud, Droplets, MapPin, Thermometer } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface WeatherData {
  temp_c: number;
  feels_like_c: number;
  humidity: number;
  desc: string;
}

export function WeatherWidget() {
  const t = useTranslations("widgets");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchJson<WeatherData>("/api/weather")
      .then((d) => setWeather(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Animasi ulang tiap pindah rute (sidebar persisten) dan saat data tiba.
  // Decimals suhu mengikuti digit desimal target akhir agar teks diam
  // sama persis dengan reprentasi temp_c sebelumnya.
  const pathname = usePathname();
  const tempTarget = weather?.temp_c ?? 0;
  const tempStr = String(tempTarget);
  const tempDot = tempStr.indexOf(".");
  const tempDecimals = tempDot >= 0 ? tempStr.length - tempDot - 1 : 0;
  const animTemp = useCountUp(tempTarget, 1200, !!weather, tempDecimals, pathname);
  const animHumidity = useCountUp(weather?.humidity ?? 0, 1200, !!weather, 0, pathname);
  const humidityShown = Math.round(animHumidity);
  const humidityBar = Math.min(100, Math.max(0, animHumidity));

  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Cloud className="h-4 w-4 text-primary" />
        {t("weatherTitle")}
      </div>

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <MapPin className="h-3 w-3" />
        Tangerang Selatan, ID
      </div>

      {loading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-3 w-32" />
          <div className="flex gap-4 mt-1">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
      ) : weather ? (
        <div className="flex flex-col gap-1">
          <p className="text-3xl font-bold text-foreground">{animTemp}°C</p>
          <p className="text-xs text-muted-foreground">{weather.desc}</p>
          <div
            className="h-1 rounded-full bg-muted overflow-hidden"
            role="progressbar"
            aria-label={t("humidity")}
            aria-valuenow={humidityShown}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${humidityBar}%` }}
            />
          </div>
          <div className="flex items-center gap-4 mt-1 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Thermometer className="h-3 w-3" />
              {t("feelsLike", { temp: weather.feels_like_c })}
            </span>
            <span className="flex items-center gap-1">
              <Droplets className="h-3 w-3" />
              {humidityShown}%
            </span>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t("weatherUnavailable")}</p>
      )}
    </div>
  );
}
