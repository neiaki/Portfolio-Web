import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCountUp } from "@/hooks/use-count-up";

// rAF manual: jsdom tidak menjadwalkan frame secara deterministik, jadi
// callback antre disini dan test mem-flush satu frame pada timestamp
// tertentu. performance.now di-mock ke variabel yang sama agar start
// animasi di hook terbaca konsisten dengan timestamp frame.
let now = 0;
let rafId = 0;
const rafCallbacks = new Map<number, FrameRequestCallback>();

function flushFrame(timestamp: number) {
  now = timestamp;
  const pending = [...rafCallbacks.values()];
  rafCallbacks.clear();
  act(() => {
    for (const cb of pending) cb(timestamp);
  });
}

beforeEach(() => {
  now = 0;
  rafId = 0;
  rafCallbacks.clear();
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    const id = ++rafId;
    rafCallbacks.set(id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    rafCallbacks.delete(id);
  });
  vi.spyOn(performance, "now").mockImplementation(() => now);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useCountUp", () => {
  it("default: target berubah setelah animasi pertama mulai lagi dari nol", () => {
    const { result, rerender } = renderHook(
      ({ target }: { target: number }) => useCountUp(target, 1000, true),
      { initialProps: { target: 100 } },
    );

    flushFrame(500);
    flushFrame(1000);
    expect(result.current).toBe(100);

    now = 1000;
    rerender({ target: 200 });
    // Tanpa animateOnce, transisi target baru mulai dari 0 lagi.
    expect(result.current).toBe(0);

    flushFrame(1500);
    expect(result.current).toBeGreaterThan(0);
    expect(result.current).toBeLessThan(200);

    flushFrame(2000);
    expect(result.current).toBe(200);
  });

  it("animateOnce: perubahan target sesudah animasi pertama langsung menaruh nilai akhir tanpa kembali ke nol", () => {
    const { result, rerender } = renderHook(
      ({ target }: { target: number }) =>
        useCountUp(target, 1000, true, 0, undefined, true),
      { initialProps: { target: 100 } },
    );

    // Animasi pertama berjalan normal dari 0 ke target.
    flushFrame(500);
    expect(result.current).toBeGreaterThan(0);
    expect(result.current).toBeLessThan(100);
    flushFrame(1000);
    expect(result.current).toBe(100);

    now = 1000;
    rerender({ target: 200 });
    // Tanpa satu pun frame: nilai sudah target baru, tidak ada rAF
    // yang terjadwal dan tidak ada nilai antara yang kembali ke 0.
    expect(result.current).toBe(200);
    expect(rafCallbacks.size).toBe(0);
  });

  it("animateOnce: perubahan runKey sesudah animasi pertama juga langsung menaruh nilai akhir", () => {
    const { result, rerender } = renderHook(
      ({ target, runKey }: { target: number; runKey: string }) =>
        useCountUp(target, 1000, true, 0, runKey, true),
      { initialProps: { target: 100, runKey: "a" } },
    );

    flushFrame(1000);
    expect(result.current).toBe(100);

    now = 1000;
    rerender({ target: 200, runKey: "b" });
    expect(result.current).toBe(200);
    expect(rafCallbacks.size).toBe(0);
  });
});
