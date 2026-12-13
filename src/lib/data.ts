import type { Project, Certificate } from "@/types/database";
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

export async function getProjects(): Promise<Project[]> {
  const fromGo = await fetchFromGoBackend<Project[]>("/api/projects");
  if (fromGo) return fromGo;

  if (!isSupabaseConfigured) return getGithubProjectsCached();

  try {
    const { createClient } = await import("./supabase/server");
    const supabase = await createClient();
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

  try {
    const { createClient } = await import("./supabase/server");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("slug", slug)
      .single();

    if (error) {
      const projects = await getGithubProjectsCached();
      return projects.find((p) => p.slug === slug) ?? null;
    }
    return data;
  } catch {
    const projects = await getGithubProjectsCached();
    return projects.find((p) => p.slug === slug) ?? null;
  }
}

export async function getCertificates(): Promise<Certificate[]> {
  const fromGo = await fetchFromGoBackend<Certificate[]>("/api/certificates");
  if (fromGo) return fromGo;

  if (!isSupabaseConfigured) return CERTIFICATES;

  try {
    const { createClient } = await import("./supabase/server");
    const supabase = await createClient();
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
