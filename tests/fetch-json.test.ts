import { describe, expect, it, vi } from "vitest";
import { fetchJson } from "@/lib/fetch-json";

describe("fetchJson", () => {
  it("melempar error pada status non-2xx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ error: true }) })),
    );
    await expect(fetchJson("/api/x")).rejects.toThrow("HTTP 500");
  });

  it("timeout terklasifikasi sebagai TimeoutError (bukan AbortError unmount)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const reason = (init.signal as AbortSignal).reason;
              reject(reason ?? new Error("aborted"));
            });
          }),
      ),
    );
    await expect(fetchJson("/api/slow", { timeoutMs: 20 })).rejects.toMatchObject({
      name: "TimeoutError",
    });
  });

  it("mengembalikan JSON pada respons sukses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: 1 }) })),
    );
    await expect(fetchJson<{ ok: number }>("/api/x")).resolves.toEqual({ ok: 1 });
  });
});
