"use client";

import { fetchJson } from "@/lib/fetch-json";
import { useEffect, useRef, useState } from "react";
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

// Cache sesi modul: MainLayout dirender per halaman sehingga widget ini
// remount tiap navigasi situs (terukur di browser: node kartu berganti
// dan data terambil lagi). Cache ini mengingat data terakhir sesi ini
// agar remount langsung menampilkan nilai akhir di tempat, tanpa
// animasi ulang dari nol dan tanpa skeleton.
let cachedWeather: WeatherData | null = null;

export function WeatherWidget() {
  const t = useTranslations("widgets");
  const [weather, setWeather] = useState<WeatherData | null>(() => cachedWeather);
  const [loading, setLoading] = useState(() => cachedWeather === null);
  // Bila cache sesi ada, pemuatan ini bukan yang pertama: tampilkan
  // nilai akhir langsung (animasi hanya pada pemuatan pertama situs).
  // Ref menangkap status saat mount pertama instance ini saja.
  const holdFinal = useRef(cachedWeather !== null).current;

  useEffect(() => {
    fetchJson<WeatherData>("/api/weather")
      .then((d) => {
        cachedWeather = d;
        setWeather(d);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Animasi hanya pada pemuatan pertama: tanpa runKey pathname dan
  // animateOnce membuat navigasi atau perubahan data sesudah animasi
  // pertama langsung menampilkan nilai akhir.
  // Decimals suhu mengikuti digit desimal target akhir agar teks diam
  // sama persis dengan reprentasi temp_c sebelumnya.
  const tempTarget = weather?.temp_c ?? 0;
  const tempStr = String(tempTarget);
  const tempDot = tempStr.indexOf(".");
  const tempDecimals = tempDot >= 0 ? tempStr.length - tempDot - 1 : 0;
  const animActive = !!weather && !holdFinal;
  const animTemp = useCountUp(tempTarget, 1200, animActive, tempDecimals, undefined, true);
  const animHumidity = useCountUp(weather?.humidity ?? 0, 1200, animActive, 0, undefined, true);
  // Remount dari cache sesi: nilai akhir langsung, tanpa animasi.
  const tempShown = holdFinal ? tempTarget : animTemp;
  const humidityDisplay = holdFinal ? (weather?.humidity ?? 0) : animHumidity;
  const humidityShown = Math.round(humidityDisplay);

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
          <p className="text-3xl font-bold text-foreground">{tempShown}°C</p>
          <p className="text-xs text-muted-foreground">{weather.desc}</p>
          {/* Meter tetesan dekoratif: tiap tetes terisi sepertiga rentang
              kelembaban, opacity mengikuti pecahan terisinya. Ikon
              disembunyikan dari AT, persen tetap terbaca sebagai teks. */}
          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-muted-foreground">
            <span aria-hidden="true" className="flex items-center gap-1">
              {[0, 1, 2].map((i) => {
                const fill = Math.min(
                  1,
                  Math.max(0, (humidityDisplay / 100) * 3 - i),
                );
                return (
                  <Droplets
                    key={i}
                    className="h-4 w-4 text-primary"
                    style={{ opacity: 0.25 + 0.75 * fill }}
                  />
                );
              })}
            </span>
            <span className="sr-only">{t("humidity")}</span>
            <span>{humidityShown}%</span>
          </div>
          <div className="flex items-center gap-4 mt-1 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Thermometer className="h-3 w-3" />
              {t("feelsLike", { temp: weather.feels_like_c })}
            </span>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t("weatherUnavailable")}</p>
      )}
    </div>
  );
}
