"use client";

import { useEffect, useRef, useState } from "react";
import { Bitcoin, TrendingUp, TrendingDown, Flame, LineChart, Building2, DollarSign, Gem, Globe, Landmark, Gauge, ArrowUpRight, ArrowDownRight, PieChart } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale } from "@/lib/i18n-client";
import { Sparkline } from "./sparkline";
import { fetchJson } from "@/lib/fetch-json";

// Tumpukan batangan logam (stack of bars) — 2 di bawah + 1 di atas. Emas & perak.
function IngotIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      {/* baris bawah kiri */}
      <path d="M3.2 14h6.4l1 4H2.2l1-4Z" />
      {/* baris bawah kanan */}
      <path d="M14.4 14h6.4l1 4h-8.4l1-4Z" />
      {/* batang atas (tengah) */}
      <path d="M8.8 7.5h6.4l1 4H7.8l1-4Z" />
    </svg>
  );
}

// Drum minyak 3D — lid elips + lubang bung + ring band, gaya solid glyph.
// fillRule evenodd: garis band/rim & lubang jadi punch-out (tembus ke background).
function OilDrumIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C7.6 2 5 3.4 5 5v14c0 1.6 2.6 3 7 3s7-1.4 7-3V5c0-1.6-2.6-3-7-3Zm-3 2.2a1 1 0 1 0 2 0 1 1 0 0 0-2 0ZM5.6 7.6h12.8v0.9H5.6v-0.9Zm0 4.1h12.8v0.9H5.6v-0.9Zm0 4.1h12.8v0.9H5.6v-0.9Z"
      />
    </svg>
  );
}

// Komoditas tak punya logo — pakai ikon berwarna (lebih rapi dari emoji).
const COMMODITY_ICON: Record<string, React.ReactNode> = {
  "GC=F": <IngotIcon className="h-3.5 w-3.5 text-amber-500" />,
  "SI=F": <IngotIcon className="h-3.5 w-3.5 text-slate-400" />,
  "PL=F": <IngotIcon className="h-3.5 w-3.5 text-sky-300" />,
  "CL=F": <OilDrumIcon className="h-3.5 w-3.5 text-zinc-500" />,
  "BZ=F": <OilDrumIcon className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" />,
  "NG=F": <Flame className="h-3.5 w-3.5 text-orange-500" />,
};

type Crypto = { id: string; symbol: string; name: string; image: string; price: number; change7d: number; spark: number[]; marketCap: number | null };
type Trending = { id: string; symbol: string; name: string; thumb: string; rank: number | null; price: number | null; change24h: number; marketCap: number | null };
type Quote = { symbol: string; name: string; price: number; change7d: number; change24h: number; currency: string; spark: number[]; logo?: string | null };

type Commodity = Quote & { emoji?: string | null };

type Mover = { id: string; symbol: string; name: string; image: string; price: number; change24h: number; rank: number | null };
type GlobalData = { totalMcap: number; vol24h: number; btcDom: number; ethDom: number; mcapChange24h: number; activeCoins: number };
type FearGreed = { value: number; classification: string };

type CryptoResp = { top: Crypto[]; trending: Trending[]; gainers: Mover[]; losers: Mover[]; global: GlobalData | null; fearGreed: FearGreed | null };
type UsResp = { indices: Quote[]; stocks: Quote[] };
type IdResp = { indices: Quote[]; stocks: Quote[] };
type ForexResp = { pairs: Quote[] };
type CommodResp = { items: Commodity[] };
type Etf = Quote & { aum: number | null };
type EtfCategory = { key: string; en: string; id: string; items: Etf[] };
type EtfResp = { top: Etf[]; categories: EtfCategory[] };
type GlobalResp = { asia: Quote[]; europe: Quote[] };
type RatesResp = { treasury: Quote[]; vix: Quote | null };

function fmtUSD(n: number, localeTag = "en-US"): string {
  if (n >= 1) return `$${n.toLocaleString(localeTag, { maximumFractionDigits: 2 })}`;
  return `$${n.toLocaleString(localeTag, { maximumFractionDigits: 6 })}`;
}
function fmtIDR(n: number, localeTag = "en-US"): string {
  return `Rp${n.toLocaleString(localeTag, { maximumFractionDigits: 0 })}`;
}
function fmtNum(n: number, localeTag = "en-US"): string {
  return n.toLocaleString(localeTag, { maximumFractionDigits: 2 });
}
function fmtForex(n: number, localeTag = "en-US"): string {
  if (n >= 1000) return n.toLocaleString(localeTag, { maximumFractionDigits: 0 });
  if (n >= 10) return n.toLocaleString(localeTag, { maximumFractionDigits: 2 });
  return n.toLocaleString(localeTag, { maximumFractionDigits: 4 });
}
function fmtPct(n: number, localeTag = "en-US"): string {
  return `${n.toLocaleString(localeTag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}
function fmtMcap(n: number | null, localeTag = "en-US"): string | null {
  if (n == null || n <= 0) return null;
  const scaled = (v: number) =>
    v.toLocaleString(localeTag, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  if (n >= 1e12) return `$${scaled(n / 1e12)}T`;
  if (n >= 1e9) return `$${scaled(n / 1e9)}B`;
  if (n >= 1e6) return `$${scaled(n / 1e6)}M`;
  if (n >= 1e3) return `$${scaled(n / 1e3)}K`;
  return `$${n.toLocaleString(localeTag, { maximumFractionDigits: 0 })}`;
}

function Change({ value }: { value: number }) {
  const localeTag = useLocale() === "id" ? "id-ID" : "en-US";
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium ${
        positive ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
      }`}
    >
      {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {positive ? "+" : ""}
      {value.toLocaleString(localeTag, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}
      %
    </span>
  );
}

// Warna brand ikon header: Bitcoin kuning-oranye khas, dolar hijau dolar.
function brandIconProps(Icon: typeof Bitcoin, baseClassName: string) {
  if (Icon === Bitcoin) return { className: baseClassName, style: { color: "#F7931A" } };
  if (Icon === DollarSign) return { className: `${baseClassName} text-green-600 dark:text-green-400` };
  return { className: baseClassName };
}

function Section({ icon: Icon, title, subtitle, fill, children }: { icon: typeof Bitcoin; title: string; subtitle?: string; fill?: boolean; children: React.ReactNode }) {
  return (
    <div className={`rounded-xl border border-border bg-card ${fill ? "flex h-full flex-col" : "h-fit"}`}>
      <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
        <Icon {...brandIconProps(Icon, "h-4 w-4 text-primary")} />
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {subtitle && <span className="ml-auto text-[11px] text-muted-foreground">{subtitle}</span>}
      </div>
      <div className={`divide-y divide-border/40 ${fill ? "flex flex-1 flex-col" : ""}`}>{children}</div>
    </div>
  );
}

// Glyph brand untuk koin utama (permintaan pemilik): BTC kuning-oranye
// khas Bitcoin (#F7931A), dolar USDC hijau dolar — selalu berwarna,
// tidak bergantung pada foto eksternal yang bisa monokrom/gagal load.
const COIN_BRAND_GLYPH: Record<string, React.ReactNode> = {
  BTC: <Bitcoin className="h-4 w-4" strokeWidth={2.2} style={{ color: "#F7931A" }} aria-hidden="true" />,
  USDC: <DollarSign className="h-4 w-4 text-green-600 dark:text-green-400" strokeWidth={2.4} aria-hidden="true" />,
};
const COIN_BRAND_BADGE: Record<string, string> = {
  BTC: "bg-[#F7931A]/15 ring-1 ring-[#F7931A]/50",
  USDC: "bg-green-500/15 ring-1 ring-green-500/40",
};

// Ikon baris dengan fallback: kalau gambar gagal load → badge inisial simbol.
function RowIcon({ img, iconEl, symbol, name }: { img?: string | null; iconEl?: React.ReactNode; symbol: string; name: string }) {
  const [err, setErr] = useState(false);
  const brandGlyph = COIN_BRAND_GLYPH[symbol.toUpperCase()];
  if (brandGlyph) {
    return (
      <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${COIN_BRAND_BADGE[symbol.toUpperCase()]}`} role="img" aria-label={name}>
        {brandGlyph}
      </div>
    );
  }
  if (iconEl) return <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">{iconEl}</div>;
  if (img && !err) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={img}
        alt={name}
        onError={() => setErr(true)}
        className="h-6 w-6 shrink-0 rounded-full bg-muted object-contain"
        loading="lazy"
      />
    );
  }
  return (
    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground">
      {symbol.slice(0, 3)}
    </div>
  );
}

function Row({
  rank,
  subRank,
  img,
  iconEl,
  symbol,
  name,
  mcap,
  price,
  change7d,
  spark,
  showChange = true,
}: {
  rank?: number;
  subRank?: number | null;
  img?: string | null;
  iconEl?: React.ReactNode;
  symbol: string;
  name: string;
  mcap?: string | null;
  price: string;
  change7d: number;
  spark?: number[];
  showChange?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      {rank != null && (
        <span
          className={`flex shrink-0 flex-col items-center leading-tight text-muted-foreground ${
            subRank != null ? "w-8" : "w-4"
          }`}
        >
          <span className="text-[11px]">{rank}</span>
          {subRank != null && <span className="text-[11px] text-muted-foreground">#{subRank}</span>}
        </span>
      )}
      <RowIcon img={img} iconEl={iconEl} symbol={symbol} name={name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        <p className="text-[11px] uppercase text-muted-foreground">
          {symbol}
          {mcap && <span className="normal-case text-muted-foreground"> · {mcap}</span>}
        </p>
      </div>
      {spark && spark.length > 1 && <Sparkline data={spark} positive={change7d >= 0} className="hidden shrink-0 sm:block" />}
      <div className="flex w-28 shrink-0 flex-col items-end">
        <span className="text-sm font-medium tabular-nums text-foreground">{price}</span>
        {showChange && <Change value={change7d} />}
      </div>
    </div>
  );
}

function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <Skeleton className="h-6 w-6 rounded-full" />
      <div className="flex-1 space-y-1">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-2.5 w-10" />
      </div>
      <Skeleton className="h-4 w-16" />
    </div>
  );
}

function GlobalOverview({ g, locale }: { g: GlobalData; locale: string }) {
  const id = locale === "id";
  const loc = id ? "id-ID" : "en-US";
  const othersDom = Math.max(0, 100 - g.btcDom - g.ethDom);
  const stats: { label: string; value: string; change?: number }[] = [
    { label: "Total Market Cap", value: fmtMcap(g.totalMcap, loc) ?? "—", change: g.mcapChange24h },
    { label: id ? "Volume 24j" : "24h Volume", value: fmtMcap(g.vol24h, loc) ?? "—" },
    { label: "BTC Dominance", value: `${g.btcDom.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` },
    { label: "ETH Dominance", value: `${g.ethDom.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` },
    { label: id ? "Dominasi Lainnya" : "Others Dominance", value: `${othersDom.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` },
    { label: id ? "Koin Aktif" : "Active Coins", value: g.activeCoins.toLocaleString(loc) },
  ];
  return (
    <div className="grid h-full auto-rows-fr grid-cols-2 gap-px overflow-hidden bg-border/40 sm:grid-cols-3">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col justify-center gap-0.5 bg-card px-4 py-3">
          <span className="text-[11px] text-muted-foreground">{s.label}</span>
          <span className="text-sm font-semibold tabular-nums text-foreground">{s.value}</span>
          {s.change != null && <Change value={s.change} />}
        </div>
      ))}
    </div>
  );
}

const FNG_COLOR = (v: number) =>
  v <= 24 ? "text-red-500" : v <= 44 ? "text-orange-500" : v <= 55 ? "text-yellow-500" : v <= 75 ? "text-lime-500" : "text-green-500";
const FNG_HEX = (v: number) =>
  v <= 24 ? "#ef4444" : v <= 44 ? "#f97316" : v <= 55 ? "#eab308" : v <= 75 ? "#84cc16" : "#22c55e";

function FearGreedGauge({ f }: { f: FearGreed; locale: string }) {
  const cx = 100;
  const cy = 104;
  const r = 78;
  const v = Math.max(0, Math.min(100, f.value));
  const angle = ((180 - v * 1.8) * Math.PI) / 180; // 0→kiri(180°), 100→kanan(0°)
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const needleLen = r - 6;
  const nx = cx + needleLen * cos;
  const ny = cy - needleLen * sin;
  const bx = cx + (r + 14) * cos;
  const by = cy - (r + 14) * sin;
  const hex = FNG_HEX(v);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 px-4 py-4">
      <p className="self-start text-sm font-bold text-foreground">
        Now: <span className={FNG_COLOR(v)}>{f.classification}</span>
      </p>
      <svg viewBox="0 0 200 128" className="w-full max-w-[260px]" role="img" aria-label={`Fear and Greed ${v}`}>
        <defs>
          <linearGradient id="fng-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="30%" stopColor="#f97316" />
            <stop offset="50%" stopColor="#eab308" />
            <stop offset="70%" stopColor="#84cc16" />
            <stop offset="100%" stopColor="#22c55e" />
          </linearGradient>
        </defs>
        {/* Busur gradient */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="url(#fng-grad)"
          strokeWidth="15"
          strokeLinecap="round"
        />
        {/* Jarum */}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-muted-foreground" />
        {/* Hub */}
        <circle cx={cx} cy={cy} r="7" className="fill-muted-foreground" />
        <circle cx={cx} cy={cy} r="3" className="fill-background" />
        {/* Badge angka */}
        <circle cx={bx} cy={by} r="14" fill={hex} />
        <text x={bx} y={by} textAnchor="middle" dominantBaseline="central" className="fill-white text-[14px] font-bold">
          {v}
        </text>
      </svg>
    </div>
  );
}

type TabKey = "crypto" | "stocks" | "etf" | "currency";

function TabCard({
  active,
  onClick,
  icon: Icon,
  title,
  desc,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Bitcoin;
  title: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
        active
          ? "border-primary bg-primary/5"
          : "border-border bg-card hover:bg-accent/50"
      }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
        }`}
      >
        <Icon {...brandIconProps(Icon, "h-4 w-4")} />
      </div>
      <div className="min-w-0 flex-1">
        {/* Judul terkunci 1 baris agar tinggi kedua baris tab mobile sama;
            sublabel disembunyikan di <sm — di kolom sempit isinya selalu
            terpotong ellipsis dan tak terbaca. */}
        <p className={`truncate text-sm font-semibold ${active ? "text-foreground" : "text-foreground"}`}>{title}</p>
        <p className="hidden truncate text-[11px] text-muted-foreground sm:block">{desc}</p>
      </div>
    </button>
  );
}

const REFRESH_MS = 60_000; // auto-refresh tiap 60 detik agar page yang kebuka tetap sync

export function MarketDashboard({ locale }: { locale: string }) {
  const [crypto, setCrypto] = useState<CryptoResp | null>(null);
  const [us, setUs] = useState<UsResp | null>(null);
  const [id, setId] = useState<IdResp | null>(null);
  const [forex, setForex] = useState<ForexResp | null>(null);
  const [commod, setCommod] = useState<CommodResp | null>(null);
  const [etf, setEtf] = useState<EtfResp | null>(null);
  const [global, setGlobal] = useState<GlobalResp | null>(null);
  const [rates, setRates] = useState<RatesResp | null>(null);
  const [loading, setLoading] = useState(true);
  // Cermin reaktif settledRef: section yang datanya sudah tiba tidak lagi
  // tertutup skeleton global saat key lain di tab yang sama masih dimuat.
  const [settledKeys, setSettledKeys] = useState<Set<string>>(new Set());
  const keyLoading = (key: string) => loading && !settledKeys.has(key);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [tab, setTab] = useState<TabKey>("crypto");
  const settledRef = useRef(new Set<string>());
  const inflightRef = useRef(new Map<string, Promise<boolean>>());
  const tabRef = useRef<TabKey>("crypto");

  // Sinkron tab dengan URL (?tab=) agar bisa di-bookmark / share.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("tab");
    if (p === "stocks" || p === "etf" || p === "currency") { tabRef.current = p; setTab(p); }
  }, []);
  const selectTab = (k: TabKey) => {
    tabRef.current = k;
    setTab(k);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", k);
    window.history.replaceState(null, "", url);
  };

  // Pemuatan per-endpoint: tab aktif dimuat lebih dulu dan selesai sendiri;
  // endpoint lain menyusul di latar. Kegagalan satu endpoint tidak
  // mengosongkan data lama (last-good), dan "updated" hanya bila ada sukses.
  const TAB_KEYS: Record<TabKey, string[]> = {
    crypto: ["crypto"],
    stocks: ["us", "id", "global"],
    etf: ["etf"],
    currency: ["forex", "commod", "rates"],
  };
  const ALL_KEYS = ["crypto", "us", "id", "forex", "commod", "etf", "global", "rates"];

  const applyResult = (key: string, v: unknown): boolean => {
    if (typeof v !== "object" || v === null) return false;
    const r = v as Record<string, unknown>;
    const arr = (k: string) => Array.isArray(r[k]) && (r[k] as unknown[]).length > 0;
    // Validasi bentuk minimal per endpoint: respons 200 berbentuk {} tidak
    // boleh menandai key settle semu (retry re-entry tetap mungkin).
    switch (key) {
      case "crypto": if (!arr("top")) return false; setCrypto(v as CryptoResp); return true;
      case "us": if (!arr("indices") && !arr("stocks")) return false; setUs(v as UsResp); return true;
      case "id": if (!arr("indices") && !arr("stocks")) return false; setId(v as IdResp); return true;
      case "forex": if (!arr("pairs")) return false; setForex(v as ForexResp); return true;
      case "commod": if (!arr("items")) return false; setCommod(v as CommodResp); return true;
      case "etf": if (!arr("top") && !arr("categories")) return false; setEtf(v as EtfResp); return true;
      case "global": if (!arr("asia") && !arr("europe")) return false; setGlobal(v as GlobalResp); return true;
      case "rates": if (!arr("treasury") && !(typeof r.vix === "object" && r.vix !== null && typeof (r.vix as Record<string, unknown>).price === "number")) return false; setRates(v as RatesResp); return true;
      default: return false;
    }
  };

  const loadOne = (key: string): Promise<boolean> => {
    const existing = inflightRef.current.get(key);
    if (existing) return existing;
    const url = `/api/market/${key === "commod" ? "commodities" : key}`;
    const promise = (async () => {
      try {
        const v = await fetchJson<unknown>(url, { timeoutMs: 25000 });
        const ok = applyResult(key, v);
        if (ok) {
          settledRef.current.add(key);
          setSettledKeys((prev) => {
            if (prev.has(key)) return prev;
            const next = new Set(prev);
            next.add(key);
            return next;
          });
        }
        return ok;
      } catch {
        return false;
      } finally {
        inflightRef.current.delete(key);
      }
    })();
    inflightRef.current.set(key, promise);
    return promise;
  };

  const loadKeys = async (keys: string[]) => {
    const results = await Promise.all(keys.map(loadOne));
    if (results.some(Boolean)) setUpdatedAt(new Date());
    return results;
  };

  useEffect(() => {
    let active = true;
    // Muat tab aktif dulu, lalu sisanya di latar belakang.
    void (async () => {
      const initialTab = tabRef.current;
      const activeKeys = TAB_KEYS[initialTab];
      const rest = ALL_KEYS.filter((k) => !activeKeys.includes(k));
      // Semua endpoint mulai bersamaan (dedupe inflight), fetch tab aktif
      // diinisiasi PERTAMA agar di HTTP/1.1 tidak antre di belakang rest;
      // loading hanya menunggu tab aktif selesai, sisanya mengisi saat tiba.
      const activePromise = loadKeys(activeKeys);
      const restPromise = loadKeys(rest);
      await activePromise;
      // Guard tabRef: bila user sudah pindah tab sebelum load awal selesai,
      // tab-baru yang kini mengatur loading-nya sendiri (tab-effect) —
      // jangan matikan loading tab baru dari jalur mount ini.
      if (active && tabRef.current === initialTab) setLoading(false);
      void restPromise;
    })();
    // Skip refresh saat tab di background; refetch begitu tab terlihat lagi.
    const interval = setInterval(() => { if (!document.hidden) void loadKeys(ALL_KEYS); }, REFRESH_MS);
    const onVisible = () => { if (!document.hidden) void loadKeys(ALL_KEYS); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ganti tab: bila datanya belum pernah dimuat, muat sekarang dengan loading.
  useEffect(() => {
    const keys = TAB_KEYS[tab];
    // Muat HANYA endpoint yang belum settle: re-entry ke tab yang termuat
    // sebagian tidak menembak ulang endpoint yang datanya sudah ada.
    const missing = keys.filter((k) => !settledRef.current.has(k));
    if (missing.length === 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void loadKeys(missing).then(() => {
      // Tab mungkin sudah berganti lagi sebelum load ini selesai.
      if (tabRef.current === tab) setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const loc = locale === "id" ? "id-ID" : "en-US";
  const t = (en: string, idText: string) => (locale === "id" ? idText : en);
  const sevenDay = t("7-day change", "perubahan 7 hari");
  const unavailable = <p className="px-4 py-6 text-center text-xs text-muted-foreground">{t("Unavailable", "Tidak tersedia")}</p>;
  const marketDown = !updatedAt && !loading;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span className="relative flex h-2 w-2">
          <span className={`absolute inline-flex h-full w-full rounded-full ${marketDown ? "bg-muted-foreground/40" : "animate-ping bg-green-500/60"}`} />
          <span className={`relative inline-flex h-2 w-2 rounded-full ${marketDown ? "bg-muted-foreground/40" : "bg-green-500"}`} />
        </span>
        {!updatedAt
          ? loading
            ? t("Loading market data…", "Memuat data market…")
            : t("Unavailable", "Tidak tersedia")
          : `${t("Auto-refresh every 60s · updated", "Auto-refresh tiap 60d · diperbarui")} ${updatedAt.toLocaleTimeString(locale === "id" ? "id-ID" : "en-US")}`}
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TabCard active={tab === "crypto"} onClick={() => selectTab("crypto")} icon={Bitcoin}
          title="Crypto" desc={t("Coins, trending, movers", "Koin, trending, movers")} />
        <TabCard active={tab === "stocks"} onClick={() => selectTab("stocks")} icon={LineChart}
          title={t("Stocks", "Saham")} desc={t("US, Indonesia, global", "AS, Indonesia, global")} />
        <TabCard active={tab === "etf"} onClick={() => selectTab("etf")} icon={PieChart}
          title="ETF" desc={t("Halal & global ETFs", "ETF halal & global")} />
        <TabCard active={tab === "currency"} onClick={() => selectTab("currency")} icon={DollarSign}
          title={t("Currency", "Mata Uang")} desc={t("Forex & commodities", "Forex & komoditas")} />
      </div>

      {tab === "crypto" && (
      <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Global Market Overview */}
      <Section icon={Globe} title={t("Crypto Market Overview", "Ringkasan Pasar Crypto")} fill>
        {keyLoading("crypto") ? (
          <div className="px-4 py-6"><Skeleton className="h-20 w-full" /></div>
        ) : crypto?.global ? (
          <GlobalOverview g={crypto.global} locale={locale} />
        ) : unavailable}
      </Section>

      {/* Fear & Greed Index */}
      <Section icon={Gauge} title={t("Fear & Greed Index", "Indeks Fear & Greed")} subtitle={t("market sentiment", "sentimen pasar")} fill>
        {keyLoading("crypto") ? (
          <div className="px-4 py-6"><Skeleton className="h-24 w-full" /></div>
        ) : crypto?.fearGreed ? (
          <FearGreedGauge f={crypto.fearGreed} locale={locale} />
        ) : unavailable}
      </Section>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      {/* Crypto Top 10 */}
      <Section icon={Bitcoin} title="Crypto — Top 10" subtitle={sevenDay}>
        {keyLoading("crypto")
          ? Array.from({ length: 10 }).map((_, i) => <RowSkeleton key={i} />)
          : crypto?.top?.length
            ? crypto.top.map((c, i) => (
                <Row key={c.id} rank={i + 1} img={c.image} symbol={c.symbol} name={c.name} mcap={fmtMcap(c.marketCap, loc)} price={fmtUSD(c.price, loc)} change7d={c.change7d} spark={c.spark} />
              ))
            : unavailable}
      </Section>

      {/* Crypto Trending 10 */}
      <Section icon={Flame} title={t("Crypto — Trending", "Crypto — Trending")} subtitle={t("24h change", "perubahan 24 jam")}>
        {keyLoading("crypto")
          ? Array.from({ length: 10 }).map((_, i) => <RowSkeleton key={i} />)
          : crypto?.trending?.length
            ? crypto.trending.map((c, i) => (
                <Row
                  key={c.id}
                  rank={i + 1}
                  subRank={c.rank}
                  img={c.thumb}
                  symbol={c.symbol}
                  name={c.name}
                  mcap={fmtMcap(c.marketCap, loc)}
                  price={c.price != null ? fmtUSD(c.price, loc) : "—"}
                  change7d={c.change24h}
                  showChange={c.price != null}
                />
              ))
            : unavailable}
      </Section>

      {/* Top Gainers 24h */}
      <Section icon={ArrowUpRight} title={t("Top Gainers", "Kenaikan Tertinggi")} subtitle={t("24h change", "perubahan 24 jam")}>
        {keyLoading("crypto")
          ? Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)
          : crypto?.gainers?.length
            ? crypto.gainers.map((c, i) => (
                <Row key={c.id} rank={i + 1} subRank={c.rank} img={c.image} symbol={c.symbol} name={c.name} price={fmtUSD(c.price, loc)} change7d={c.change24h} />
              ))
            : unavailable}
      </Section>

      {/* Top Losers 24h */}
      <Section icon={ArrowDownRight} title={t("Top Losers", "Penurunan Tertinggi")} subtitle={t("24h change", "perubahan 24 jam")}>
        {keyLoading("crypto")
          ? Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)
          : crypto?.losers?.length
            ? crypto.losers.map((c, i) => (
                <Row key={c.id} rank={i + 1} subRank={c.rank} img={c.image} symbol={c.symbol} name={c.name} price={fmtUSD(c.price, loc)} change7d={c.change24h} />
              ))
            : unavailable}
      </Section>
      </div>
      </div>
      )}

      {tab === "stocks" && (
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      {/* US Market */}
      <Section icon={LineChart} title={t("US Market", "Pasar AS")} subtitle={sevenDay}>
        {keyLoading("us") ? (
          Array.from({ length: 6 }).map((_, i) => <RowSkeleton key={i} />)
        ) : (
          <>
            {us?.indices?.map((q) => (
              <Row key={q.symbol} img={q.logo} symbol={q.symbol.replace("^", "")} name={q.name} price={fmtNum(q.price, loc)} change7d={q.change7d} spark={q.spark} />
            ))}
            {us?.stocks?.length
              ? us.stocks.map((q, i) => (
                  <Row key={q.symbol} rank={i + 1} img={q.logo} symbol={q.symbol} name={q.name} price={fmtUSD(q.price, loc)} change7d={q.change7d} spark={q.spark} />
                ))
              : !us?.indices?.length && unavailable}
          </>
        )}
      </Section>

      {/* Indonesia Market */}
      <Section icon={Building2} title={t("Indonesia Market", "Pasar Indonesia")} subtitle={sevenDay}>
        {keyLoading("id") ? (
          Array.from({ length: 6 }).map((_, i) => <RowSkeleton key={i} />)
        ) : id?.indices?.length || id?.stocks?.length ? (
          <>
            {id?.indices?.map((q) => (
              <Row key={q.symbol} img={q.logo} symbol={q.symbol.replace(/[\^]|\.JK/g, "")} name={q.name} price={fmtNum(q.price, loc)} change7d={q.change7d} spark={q.spark} />
            ))}
            {id?.stocks?.map((q, i) => (
              <Row key={q.symbol} rank={i + 1} img={q.logo} symbol={q.symbol.replace(".JK", "")} name={q.name} price={fmtIDR(q.price, loc)} change7d={q.change7d} spark={q.spark} />
            ))}
          </>
        ) : (
          unavailable
        )}
      </Section>

      {/* Global Indices (Asia + Europe) */}
      <Section icon={Globe} title={t("Global Indices", "Indeks Global")} subtitle={sevenDay}>
        {keyLoading("global") ? (
          Array.from({ length: 6 }).map((_, i) => <RowSkeleton key={i} />)
        ) : global?.asia?.length || global?.europe?.length ? (
          <>
            {global?.asia?.map((q) => (
              <Row key={q.symbol} img={q.logo} symbol={q.symbol.replace("^", "")} name={q.name} price={fmtNum(q.price, loc)} change7d={q.change7d} spark={q.spark} />
            ))}
            {global?.europe?.map((q) => (
              <Row key={q.symbol} img={q.logo} symbol={q.symbol.replace("^", "")} name={q.name} price={fmtNum(q.price, loc)} change7d={q.change7d} spark={q.spark} />
            ))}
          </>
        ) : (
          unavailable
        )}
      </Section>
      </div>
      )}

      {tab === "etf" && (
      <div className="flex flex-col gap-5">
      {/* Top 10 ETF global by AUM */}
      <Section icon={PieChart} title={t("ETF — Top 10 by AUM", "ETF — 10 Terbesar by AUM")} subtitle={sevenDay}>
        {keyLoading("etf")
          ? Array.from({ length: 10 }).map((_, i) => <RowSkeleton key={i} />)
          : etf?.top?.length
            ? etf.top.map((q, i) => {
                const aum = fmtMcap(q.aum, loc);
                return (
                  <Row key={q.symbol} rank={i + 1} img={q.logo} symbol={q.symbol.replace(".L", "")} name={q.name} mcap={aum ? `AUM ${aum}` : null} price={fmtUSD(q.price, loc)} change7d={q.change7d} spark={q.spark} />
                );
              })
            : unavailable}
      </Section>

      {/* Kategori ETF */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      {keyLoading("etf")
        ? Array.from({ length: 4 }).map((_, i) => (
            <Section key={i} icon={PieChart} title="…" subtitle={sevenDay}>
              {Array.from({ length: 4 }).map((_, j) => <RowSkeleton key={j} />)}
            </Section>
          ))
        : etf?.categories?.length
          ? etf.categories.map((cat) => (
              <Section key={cat.key} icon={PieChart} title={locale === "id" ? cat.id : cat.en} subtitle={sevenDay}>
                {cat.items.length
                  ? cat.items.map((q, i) => {
                      const aum = fmtMcap(q.aum, loc);
                      return (
                        <Row key={q.symbol} rank={i + 1} img={q.logo} symbol={q.symbol.replace(".L", "")} name={q.name} mcap={aum ? `AUM ${aum}` : null} price={fmtUSD(q.price, loc)} change7d={q.change7d} spark={q.spark} />
                      );
                    })
                  : unavailable}
              </Section>
            ))
          : unavailable}
      </div>
      </div>
      )}

      {tab === "currency" && (
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      {/* Forex — 24h change */}
      <Section icon={DollarSign} title={t("Forex", "Forex (Kurs)")} subtitle={t("24h change", "perubahan 24 jam")}>
        {keyLoading("forex")
          ? Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)
          : forex?.pairs?.length
            ? forex.pairs.map((q) => (
                <Row key={q.symbol} img={q.logo} symbol={q.symbol.replace("=X", "")} name={q.name} price={fmtForex(q.price, loc)} change7d={q.change24h} />
              ))
            : unavailable}
      </Section>

      {/* Commodities */}
      <Section icon={Gem} title={t("Commodities", "Komoditas")} subtitle={sevenDay}>
        {keyLoading("commod")
          ? Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)
          : commod?.items?.length
            ? commod.items.map((q) => (
                <Row
                  key={q.symbol}
                  iconEl={COMMODITY_ICON[q.symbol]}
                  symbol={q.symbol.replace("=F", "")}
                  name={q.name}
                  price={fmtUSD(q.price, loc)}
                  change7d={q.change7d}
                  spark={q.spark}
                />
              ))
            : unavailable}
      </Section>

      {/* Rates — US Treasury yields + VIX */}
      <Section icon={Landmark} title={t("US Treasury & VIX", "Obligasi AS & VIX")} subtitle={sevenDay}>
        {keyLoading("rates") ? (
          Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)
        ) : rates?.treasury?.length || rates?.vix ? (
          <>
            {rates?.treasury?.map((q) => (
              <Row key={q.symbol} img={q.logo} symbol={q.symbol.replace("^", "")} name={q.name} price={fmtPct(q.price, loc)} change7d={q.change7d} spark={q.spark} />
            ))}
            {rates?.vix && typeof rates.vix.price === "number" && (
              <Row img={rates.vix.logo} symbol="VIX" name={rates.vix.name} price={fmtNum(rates.vix.price, loc)} change7d={rates.vix.change7d} spark={rates.vix.spark} />
            )}
          </>
        ) : (
          unavailable
        )}
      </Section>
      </div>
      )}
    </div>
  );
}
