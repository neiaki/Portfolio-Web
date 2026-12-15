import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ViewCount } from "@/components/blog/view-count";

// Mengunci perbaikan P3 konten wave-16: label views tidak lagi hardcoded
// Inggris ("42 views" di /id) dan angkanya diformat per-locale situs.
vi.mock("next-intl", () => ({
  useTranslations: () => (_key: string, values?: Record<string, unknown>) =>
    `${values?.count} views`,
  useLocale: () => "en",
}));

describe("ViewCount", () => {
  it("menampilkan jumlah views terformat locale saat configured", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ views: 1234, configured: true }),
      })),
    );
    render(<ViewCount slug="halo" />);
    expect(await screen.findByText("1,234 views")).toBeInTheDocument();
  });

  it("tidak menampilkan apa pun saat belum dikonfigurasi", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ views: 0, configured: false }),
      })),
    );
    const { container } = render(<ViewCount slug="halo" />);
    // Beri kesempatan efek selesai; komponen harus tetap null.
    await screen.findByText("1,234 views").catch(() => null);
    expect(container).toBeEmptyDOMElement();
  });
});
