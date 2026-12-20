import { NextResponse } from "next/server";

export const revalidate = 900;

function fmtTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h} hrs ${m} mins`;
  if (m > 0) return `${m} mins`;
  return "0 mins";
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

// Tanpa API key / upstream gagal: 503/502 jujur (UI menampilkan
// unavailable) — bukan statistik mock yang disamarkan sebagai asli.
export async function GET() {
  const apiKey = process.env.WAKATIME_API_KEY;
  const oauthToken = process.env.WAKATIME_OAUTH_TOKEN;
  if (!apiKey && !oauthToken) {
    return NextResponse.json(
      { error: "wakatime not configured" },
      { status: 503 },
    );
  }

  try {
    // WakaTime menolak API key di endpoint data (403): personal OAuth
    // token (Bearer) wajib bila tersedia; Basic key hanya fallback.
    const headers = oauthToken
      ? { Authorization: `Bearer ${oauthToken}` }
      : { Authorization: `Basic ${Buffer.from(apiKey ?? "").toString("base64")}` };

    const today = new Date().toISOString().split("T")[0];
    const weekAgo = new Date(Date.now() - 7 * 86400_000).toISOString().split("T")[0];

    const [summariesRes, allTimeRes] = await Promise.all([
      fetch(
        `https://wakatime.com/api/v1/users/current/summaries?start=${weekAgo}&end=${today}`,
        { headers, next: { revalidate: 900 }, signal: AbortSignal.timeout(10_000) }
      ),
      fetch("https://wakatime.com/api/v1/users/current/all_time_since_today", {
        headers,
        next: { revalidate: 900 },
        signal: AbortSignal.timeout(10_000),
      }),
    ]);

    if (!summariesRes.ok) throw new Error("WakaTime summaries error");

    const { data: days, start, end } = await summariesRes.json() as {
      data: Array<{
        range: { date: string };
        grand_total: { total_seconds: number };
        languages: Array<{ name: string; percent: number }>;
        categories: Array<{ name: string; percent: number }>;
      }>;
      start: string;
      end: string;
    };

    const allTime = allTimeRes.ok
      ? (
          (await allTimeRes.json()) as {
            data?: { text?: string; total_seconds?: number };
          }
        ).data
      : null;

    // Aggregate totals from summaries
    const totalSeconds = days.reduce((s, d) => s + (d.grand_total?.total_seconds ?? 0), 0);
    const activeDays = days.filter((d) => (d.grand_total?.total_seconds ?? 0) > 0);
    const avgSeconds = activeDays.length > 0 ? totalSeconds / activeDays.length : 0;

    const bestDay = days.reduce(
      (best, d) =>
        (d.grand_total?.total_seconds ?? 0) > (best.grand_total?.total_seconds ?? 0) ? d : best,
      days[0]
    );

    // Aggregate languages + categories weighted by day total seconds
    const langMap = new Map<string, number>();
    const catMap = new Map<string, number>();

    for (const day of days) {
      const dayTotal = day.grand_total?.total_seconds ?? 0;
      if (dayTotal === 0) continue;
      for (const l of day.languages ?? []) {
        langMap.set(l.name, (langMap.get(l.name) ?? 0) + (l.percent / 100) * dayTotal);
      }
      for (const c of day.categories ?? []) {
        catMap.set(c.name, (catMap.get(c.name) ?? 0) + (c.percent / 100) * dayTotal);
      }
    }

    const toPercents = (map: Map<string, number>, limit?: number) => {
      const total = Array.from(map.values()).reduce((a, b) => a + b, 0);
      if (total === 0) return [];
      return Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([name, secs]) => ({ name, percent: Math.round((secs / total) * 100) }));
    };

    return NextResponse.json({
      start: fmtDate(start),
      end: fmtDate(end),
      start_date: start,
      end_date: end,
      daily_avg: fmtTime(Math.round(avgSeconds)),
      daily_avg_seconds: Math.round(avgSeconds),
      this_week: fmtTime(Math.round(totalSeconds)),
      this_week_seconds: Math.round(totalSeconds),
      best_day: bestDay
        ? {
            date: fmtDate(bestDay.range.date),
            time: fmtTime(bestDay.grand_total.total_seconds ?? 0),
            date_iso: bestDay.range.date,
            seconds: Math.round(bestDay.grand_total.total_seconds ?? 0),
          }
        : { date: "—", time: "—", date_iso: "", seconds: 0 },
      all_time: allTime?.text ?? fmtTime(Math.round(totalSeconds)),
      all_time_seconds: Math.round(allTime?.total_seconds ?? totalSeconds),
      languages: toPercents(langMap, 5),
      categories: toPercents(catMap),
    });
  } catch {
    return NextResponse.json(
      { error: "wakatime upstream unavailable" },
      { status: 502 },
    );
  }
}
