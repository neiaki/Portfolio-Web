// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  formatWakaDate,
  formatWakaDuration,
} from "@/lib/wakatime-format";

describe("formatWakaDuration", () => {
  it("EN: jam + pemisah ribuan", () => {
    expect(formatWakaDuration(5117880, "en-US")).toBe("1,421 hrs 38 mins");
  });

  it("ID: 1.421 jam 38 menit", () => {
    expect(formatWakaDuration(5117880, "id-ID")).toBe("1.421 jam 38 menit");
  });

  it("menit saja dan nol", () => {
    expect(formatWakaDuration(600, "en-US")).toBe("10 mins");
    expect(formatWakaDuration(600, "id-ID")).toBe("10 menit");
    expect(formatWakaDuration(0, "en-US")).toBe("0 mins");
    expect(formatWakaDuration(0, "id-ID")).toBe("0 menit");
  });

  it("pembulatan menit membawa ke jam (3599 → 1 jam, 7199 → 2 jam)", () => {
    expect(formatWakaDuration(3599, "en-US")).toBe("1 hrs 0 mins");
    expect(formatWakaDuration(7199, "id-ID")).toBe("2 jam 0 menit");
  });
});

describe("formatWakaDate", () => {
  it("ISO → tanggal per locale", () => {
    expect(formatWakaDate("2026-05-09", "en-US")).toBe("May 09, 2026");
    expect(formatWakaDate("2026-05-09", "id-ID")).toContain("Mei");
  });

  it("input tidak valid dikembalikan apa adanya", () => {
    expect(formatWakaDate("bukan-tanggal", "en-US")).toBe("bukan-tanggal");
  });
});
