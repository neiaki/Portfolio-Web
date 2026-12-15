import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BlogList } from "@/components/blog/blog-list";

vi.mock("@/lib/i18n-client", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));

const article = {
  id: 1,
  title: "Post Title",
  description: "Desc",
  url: "https://dev.to/x",
  published_at: "2026-01-01T00:00:00Z",
  reading_time: 3,
  cover_image: null,
  tags: ["go"],
};

describe("BlogList", () => {
  it("error HTTP menampilkan alert + retry, lalu pulih setelah retry", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [article] });
    vi.stubGlobal("fetch", fetchMock);

    render(<BlogList source="devto" />);

    const alert = await screen.findByRole("alert");
    expect(alert).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "retry" }));

    expect(await screen.findByText("Post Title")).toBeInTheDocument();
  });

  it("timeout di level komponen menampilkan alert (bukan daftar kosong), lalu pulih", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("fetch timeout", "TimeoutError"))
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [article] });
    vi.stubGlobal("fetch", fetchMock);

    render(<BlogList source="devto" />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "retry" }));

    expect(await screen.findByText("Post Title")).toBeInTheDocument();
  });
});
