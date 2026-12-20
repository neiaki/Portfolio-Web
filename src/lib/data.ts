import type { Project, Certificate, Database } from "@/types/database";
import { CERTIFICATES } from "@/data/certificates";
import { getGithubProjectsCached } from "@/lib/github";

const isSupabaseConfigured =
  !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
  !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
  process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://placeholder.supabase.co";

// Backend Go (folder backend/). Bila BACKEND_API_URL di-set, data project &
// sertifikat diambil dari service Go (yang sudah menangani urutan
// Supabase → fallback GitHub/statis). Kegagalan backend TIDAK fatal:
// fungsi-fungsi di bawah jatuh ke jalur TypeScript lama (rollback aman
// tanpa rebuild — cukup matikan proses Go / kosongkan env).
// Catatan: fallback tanpa Go itu terdegradasi — GitHub tanpa token
// (60 req/jam, tertolong cache 900 dtk) dan api-cache memory-only tanpa
// service role. Fallback penuh butuh secret TS di env web (runbook
// rollback di header docker-compose.yml).
const backendApiUrl = process.env.BACKEND_API_URL?.replace(/\/+$/, "");

async function fetchFromGoBackend<T>(path: string): Promise<T | null> {
  if (!backendApiUrl) return null;
  try {
    const res = await fetch(`${backendApiUrl}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

// Cache proses per daftar dengan TTL 900 detik — sama dengan jalur Go
// (publicCacheHeaders 900) dan fallback GitHub (withCache 900s), supaya
// paritasnya tidak berubah. Tanpa cache ini, query Supabase yang gagal
// lambat (sekitar 7 detik per render) dibayar ulang pada setiap request
// dalam satu proses, padahal hasil akhirnya sama.
// Promise yang reject langsung dikeluarkan dari cache: kegagalan tidak
// boleh disimpan, panggilan berikutnya harus mencoba lagi.
// Setiap panggilan menerima salinan dangkal agar mutasi array oleh
// pemanggil tidak meracuni cache; elemennya tetap dianggap read-only.
const LIST_CACHE_TTL_MS = 900_000;

function createListCache<T>(load: () => Promise<T[]>): () => Promise<T[]> {
  let entry: { promise: Promise<T[]>; startedAt: number } | null = null;

  return async () => {
    const now = Date.now();
    if (!entry || now - entry.startedAt >= LIST_CACHE_TTL_MS) {
      const current = { promise: load(), startedAt: now };
      entry = current;
      current.promise.catch(() => {
        if (entry === current) entry = null;
      });
    }

    const data = await entry.promise;
    return [...data];
  };
}

async function fetchProjects(): Promise<Project[]> {
  const fromGo = await fetchFromGoBackend<Project[]>("/api/projects");
  if (fromGo) return fromGo;

  if (!isSupabaseConfigured) return getGithubProjectsCached();

  try {
    // Bacaan publik anon tidak butuh cookie sesi; klien ber-cookie memaksa route dinamis.
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data ?? (await getGithubProjectsCached());
  } catch {
    return getGithubProjectsCached();
  }
}

export const getProjects = createListCache(fetchProjects);

export async function getProjectBySlug(slug: string): Promise<Project | null> {
  if (backendApiUrl) {
    const fromGo = await fetchFromGoBackend<Project>(`/api/projects/${encodeURIComponent(slug)}`);
    if (fromGo) return fromGo;
    // 404 dari Go berarti backend sehat tapi project memang tidak ada.
    // fetchFromGoBackend menyamakan 404 dengan kegagalan jaringan, jadi
    // di sini jalur lama tetap dicoba — hasilnya sama-sama null bila
    // memang tidak ada, dan tetap benar bila backend sedang mati.
  }

  if (!isSupabaseConfigured) {
    const projects = await getGithubProjectsCached();
    return projects.find((p) => p.slug === slug) ?? null;
  }

  // Slug diturunkan dari getProjects() yang sudah ter-cache 900 detik.
  // Query Supabase per slug dibayar ulang tiap render padahal daftar
  // yang sama sudah ter-cache, dan host yang unreachable gagal lambat.
  try {
    const projects = await getProjects();
    const project = projects.find((p) => p.slug === slug);
    if (project) return project;

    const githubProjects = await getGithubProjectsCached();
    return githubProjects.find((p) => p.slug === slug) ?? null;
  } catch {
    const projects = await getGithubProjectsCached();
    return projects.find((p) => p.slug === slug) ?? null;
  }
}

async function fetchCertificates(): Promise<Certificate[]> {
  const fromGo = await fetchFromGoBackend<Certificate[]>("/api/certificates");
  if (fromGo) return fromGo;

  if (!isSupabaseConfigured) return CERTIFICATES;

  try {
    // Bacaan publik anon tidak butuh cookie sesi; klien ber-cookie memaksa route dinamis.
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data, error } = await supabase
      .from("certificates")
      .select("*")
      .order("issued_date", { ascending: false });

    if (error) throw error;
    return data ?? CERTIFICATES;
  } catch {
    return CERTIFICATES;
  }
}

export const getCertificates = createListCache(fetchCertificates);
