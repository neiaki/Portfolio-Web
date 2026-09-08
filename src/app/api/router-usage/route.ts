import { NextResponse } from "next/server";
import { withCache } from "@/lib/api-cache";

export const dynamic = "force-dynamic";

// TTL 30 menit — dashboard usage tidak perlu fresh, dan free tier
// OpenRouter dibatasi 20 req/menit.
const CACHE_TTL_SECONDS = 1800;
const DAYS = 30;

const isConfigured = !!process.env.OPENROUTER_MANAGEMENT_KEY;

export type RouterUsage = {
  days: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cost: number;
  requests: number;
  updatedAt: string | null;
  configured: boolean;
};

function toNumber(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return Number.isFinite(n) ? n : 0;
}

type AnalyticsRow = Record<string, unknown>;

async function fetchOpenRouterUsage(): Promise<Omit<RouterUsage, "configured">> {
  const apiKey = process.env.OPENROUTER_MANAGEMENT_KEY;
  if (!apiKey) throw new Error("OPENROUTER_MANAGEMENT_KEY belum diatur");

  const end = new Date();
  const start = new Date(end.getTime() - DAYS * 24 * 3600_000);

  const res = await fetch("https://openrouter.ai/api/v1/analytics/query", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      metrics: ["total_usage", "tokens_prompt", "tokens_completion", "tokens_total", "request_count"],
      granularity: "day",
      time_range: {
        start: start.toISOString(),
        end: end.toISOString(),
      },
      limit: DAYS + 1,
    }),
    // Jangan cache di fetch-level; caching diatur via withCache di bawah
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) throw new Error(`OpenRouter analytics error (${res.status})`);

  const payload = (await res.json()) as {
    data?: { data?: AnalyticsRow[] };
  };
  const rows = payload.data?.data ?? [];

  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;
  let cost = 0;
  let requests = 0;
  let latest: string | null = null;

  for (const row of rows) {
    promptTokens += toNumber(row.tokens_prompt);
    completionTokens += toNumber(row.tokens_completion);
    totalTokens += toNumber(row.tokens_total);
    cost += toNumber(row.total_usage);
    requests += toNumber(row.request_count);
    // Kunci time-series bisa "date__day" atau "created_at__day" tergantung sumber data
    const day =
      (row.date__day as string | undefined) ?? (row.created_at__day as string | undefined) ?? null;
    if (day && (!latest || day > latest)) latest = day;
  }

  return {
    days: DAYS,
    promptTokens,
    completionTokens,
    totalTokens,
    cost,
    requests,
    updatedAt: latest,
  };
}

function unconfigured(): RouterUsage {
  return {
    days: DAYS,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    cost: 0,
    requests: 0,
    updatedAt: null,
    configured: false,
  };
}

export async function GET() {
  if (!isConfigured) return NextResponse.json(unconfigured());

  try {
    const usage = await withCache(`openrouter:usage:${DAYS}d`, CACHE_TTL_SECONDS, fetchOpenRouterUsage);
    return NextResponse.json({ ...usage, configured: true } satisfies RouterUsage);
  } catch {
    return NextResponse.json(unconfigured());
  }
}
