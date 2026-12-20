import { afterEach, describe, expect, it, vi } from "vitest";
import { rateLimit } from "@/lib/rate-limit";

// Properti formal rate limiter (skill verify-rate-limit): di dalam satu
// window tetap dengan waktu dibekukan, setiap key diizinkan tepat pada L
// panggilan pertamanya dan ditolak pada setiap panggilan berikutnya dalam
// window itu, independen dari panggilan di bawah key lain. Oracle-nya
// agregat hitam-kotak (hitung allowed per key + monotonitas deret boolean),
// bukan model tangan atas isi limiter. Scope: limiter TS saja, satu window
// tanpa expiry; limiter Go dan perilaku lintas-reset di luar scope.

const FROZEN_NOW = 1_700_000_000_000;
let runCounter = 0;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("rateLimit formal: tepat L allowed pertama per key dalam satu window beku", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("L=1: hanya panggilan pertama lolos (anti-inflasi views)", () => {
    vi.spyOn(Date, "now").mockReturnValue(FROZEN_NOW);
    const key = `formal-l1-${runCounter++}`;
    expect(rateLimit(key, 1, 60_000)).toBe(true);
    expect(rateLimit(key, 1, 60_000)).toBe(false);
    expect(rateLimit(key, 1, 60_000)).toBe(false);
  });

  it("L=3: tepat tiga panggilan pertama lolos (contact)", () => {
    vi.spyOn(Date, "now").mockReturnValue(FROZEN_NOW);
    const key = `formal-l3-${runCounter++}`;
    expect([1, 2, 3, 4, 5].map(() => rateLimit(key, 3, 60_000))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });

  it("200 seed: allowed_k == min(attempts_k, L) dan deret per key monoton T*F*", () => {
    vi.spyOn(Date, "now").mockReturnValue(FROZEN_NOW);
    const failures: string[] = [];

    for (let seed = 0; seed < 200; seed++) {
      const rng = mulberry32(seed);
      const limit = 1 + Math.floor(rng() * 5); // L tetap per run: limit dibaca per panggilan
      const keyCount = 1 + Math.floor(rng() * 4);
      const totalCalls = 1 + Math.floor(rng() * 80);
      const prefix = `formal-${seed}-${runCounter++}`;
      const keys = Array.from({ length: keyCount }, (_, i) => `${prefix}:k${i}`);
      const attempts = new Array<number>(keyCount).fill(0);
      const allowedSeq: boolean[][] = keys.map(() => []);

      for (let call = 0; call < totalCalls; call++) {
        const ki = Math.floor(rng() * keyCount);
        attempts[ki]++;
        allowedSeq[ki].push(rateLimit(keys[ki], limit, 60_000));
      }

      for (let ki = 0; ki < keyCount; ki++) {
        const allowed = allowedSeq[ki].filter(Boolean).length;
        const expected = Math.min(attempts[ki], limit);
        if (allowed !== expected) {
          failures.push(
            `seed=${seed} key=${ki} L=${limit} attempts=${attempts[ki]} allowed=${allowed} expected=${expected}`,
          );
        }
        const seenFalse = allowedSeq[ki].indexOf(false);
        const monotonic =
          seenFalse === -1 || allowedSeq[ki].slice(seenFalse).every((v) => v === false);
        if (!monotonic) {
          failures.push(`seed=${seed} key=${ki} deret tidak monoton: ${allowedSeq[ki].join(",")}`);
        }
      }
    }

    expect(failures).toEqual([]);
  });
});
