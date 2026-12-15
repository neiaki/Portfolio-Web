import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ViewCount } from "@/components/blog/view-count";

// Locale disimulasikan per-test lewat hoisted state; translator mock
// meniru string messages asli per locale, format angka tetap dari
// komponen (toLocaleString) sehingga regresi format ID terdeteksi.
const state = vi.hoisted(() => ({ locale: "en" }));
vi.mock("@/lib/i18n-client", () => ({
  useTranslations: () => (_key: string, values?: Record<string, unknown>) =>
    state.locale === "id"
      ? `${values?.count} kali dilihat`
      : `${values?.count} views`,
  useLocale: () => state.locale,
}));

const okResponse = {
  ok: true,
  status: 200,
  json: async () => ({ views: 1234, configured: true }),
};

describe("ViewCount", () => {
  it("EN: jumlah views terformat en-US saat configured", async () => {
    state.locale = "en";
    vi.stubGlobal("fetch", vi.fn(async () => okResponse));
    render(<ViewCount slug="halo" />);
    expect(await screen.findByText("1,234 views")).toBeInTheDocument();
  });

  it("ID: jumlah views terformat id-ID (1.234 kali dilihat)", async () => {
    state.locale = "id";
    vi.stubGlobal("fetch", vi.fn(async () => okResponse));
    render(<ViewCount slug="halo" />);
    expect(await screen.findByText("1.234 kali dilihat")).toBeInTheDocument();
  });

  it("tidak menampilkan apa pun saat belum dikonfigurasi", async () => {
    state.locale = "en";
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ views: 0, configured: false }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    const { container } = render(<ViewCount slug="halo" />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
