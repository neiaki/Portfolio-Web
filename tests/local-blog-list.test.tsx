import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LocalBlogList } from "@/components/blog/local-blog-list";

vi.mock("@/lib/i18n-client", () => ({
  useTranslations: () => (key: string) => key,
}));

const post = {
  slug: "post-1",
  title: "Local Post",
  description: "Desc",
  date: "2026-01-01",
  tags: ["go"],
  readTime: 4,
};

describe("LocalBlogList", () => {
  it("error HTTP menampilkan alert + retry, lalu pulih setelah retry", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [post] });
    vi.stubGlobal("fetch", fetchMock);

    render(<LocalBlogList locale="en" />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "retry" }));

    expect(await screen.findByText("Local Post")).toBeInTheDocument();
  });

  it("daftar kosong sukses menampilkan keadaan noPosts (bukan alert)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, status: 200, json: async () => [] })),
    );

    render(<LocalBlogList locale="en" />);

    expect(await screen.findByText("noPosts")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
