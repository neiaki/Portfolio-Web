// Helper fetch JSON bersama untuk komponen klien: timeout nyata
// (AbortController), sinyal eksternal opsional digabung, dan status
// non-2xx dilempar sebagai error — bukan body {error} yang tertelan
// sebagai data valid oleh .then(r.json()) seperti pola lama.
export async function fetchJson<T>(
  url: string,
  opts: { timeoutMs?: number; signal?: AbortSignal; cache?: RequestCache; method?: string } = {},
): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 15000;
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException("fetch timeout", "TimeoutError")),
    timeoutMs,
  );

  const onExternalAbort = () => controller.abort();
  if (opts.signal) {
    if (opts.signal.aborted) controller.abort();
    else opts.signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      ...(opts.method ? { method: opts.method } : {}),
      ...(opts.cache ? { cache: opts.cache } : {}),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} dari ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onExternalAbort);
  }
}
