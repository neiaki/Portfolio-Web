import { afterEach, describe, expect, it, vi } from "vitest";
import { getClientIp } from "@/lib/rate-limit";

function req(headers: Record<string, string>) {
  return { headers: new Headers(headers) };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getClientIp tanpa TRUSTED_PROXY_CIDRS (perilaku lama)", () => {
  it("entri valid terakhir menang (proxy append-mode)", () => {
    vi.stubEnv("TRUSTED_PROXY_CIDRS", "");
    expect(getClientIp(req({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("2.2.2.2");
  });

  it("entri tidak valid dilewati; fallback x-real-ip; lalu unknown", () => {
    vi.stubEnv("TRUSTED_PROXY_CIDRS", "");
    expect(getClientIp(req({ "x-forwarded-for": "bukan-ip, 3.3.3.3" }))).toBe("3.3.3.3");
    expect(getClientIp(req({ "x-real-ip": "4.4.4.4" }))).toBe("4.4.4.4");
    // x-real-ip divalidasi penuh: oktet >255 dan leading-zero ditolak.
    expect(getClientIp(req({ "x-real-ip": "999.999.999.999" }))).toBe("unknown");
    expect(getClientIp(req({ "x-real-ip": "::ffff:999.999.999.999" }))).toBe("unknown");
    expect(getClientIp(req({ "x-real-ip": "::ffff:01.2.3.4" }))).toBe("unknown");
    expect(getClientIp(req({ "x-forwarded-for": "::ffff:999.999.999.999, 5.5.5.5" }))).toBe("5.5.5.5");
    // Pseudo-IPv6 dengan dotted-quad di posisi non-tail juga ditolak.
    expect(getClientIp(req({ "x-real-ip": "1.2.3.4::5" }))).toBe("unknown");
    expect(getClientIp(req({ "x-real-ip": "1.2.3.4:5:6:7:8:9:a:b" }))).toBe("unknown");
    expect(getClientIp(req({ "x-real-ip": "01.2.3.4" }))).toBe("unknown");
    expect(getClientIp(req({}))).toBe("unknown");
  });
});

describe("getClientIp dengan TRUSTED_PROXY_CIDRS (model Go)", () => {
  it("entri trusted di kanan dilewati; spoofed di kiri diabaikan", () => {
    vi.stubEnv("TRUSTED_PROXY_CIDRS", "10.0.0.0/8");
    // klien asli 9.9.9.9, proxy tepercaya 10.0.0.2 di akhir; 1.1.1.1 spoof klien.
    expect(getClientIp(req({ "x-forwarded-for": "1.1.1.1, 9.9.9.9, 10.0.0.2" }))).toBe("9.9.9.9");
  });

  it("semua entri trusted → entri paling kiri adalah klien", () => {
    vi.stubEnv("TRUSTED_PROXY_CIDRS", "10.0.0.0/8");
    expect(getClientIp(req({ "x-forwarded-for": "10.0.0.1, 10.0.0.2" }))).toBe("10.0.0.1");
  });

  it("CIDR mapped ::ffff:10.0.0.0/104 mengenali peer ::ffff:10.0.0.2", () => {
    vi.stubEnv("TRUSTED_PROXY_CIDRS", "::ffff:10.0.0.0/104");
    expect(
      getClientIp(req({ "x-forwarded-for": "8.8.8.8, ::ffff:10.0.0.2" })),
    ).toBe("8.8.8.8");
  });

  it("CIDR IPv6 bekerja (2001:db8::/32)", () => {
    vi.stubEnv("TRUSTED_PROXY_CIDRS", "2001:db8::/32");
    expect(
      getClientIp(req({ "x-forwarded-for": "2001:4860:4860::8888, 2001:db8::1" })),
    ).toBe("2001:4860:4860::8888");
  });

  it("mapped heksadesimal dikenali dua arah (hex peer vs CIDR dotted)", () => {
    vi.stubEnv("TRUSTED_PROXY_CIDRS", "::ffff:10.0.0.0/104");
    expect(
      getClientIp(req({ "x-forwarded-for": "8.8.8.8, ::ffff:a00:2" })),
    ).toBe("8.8.8.8");
    vi.stubEnv("TRUSTED_PROXY_CIDRS", "::ffff:a00:0/104");
    expect(
      getClientIp(req({ "x-forwarded-for": "8.8.8.8, ::ffff:10.0.0.2" })),
    ).toBe("8.8.8.8");
  });

  it("IP polos tanpa prefix = host persis", () => {
    vi.stubEnv("TRUSTED_PROXY_CIDRS", "10.0.0.2");
    expect(getClientIp(req({ "x-forwarded-for": "7.7.7.7, 10.0.0.2" }))).toBe("7.7.7.7");
    expect(getClientIp(req({ "x-forwarded-for": "7.7.7.7, 10.0.0.3" }))).toBe("10.0.0.3");
  });
});
