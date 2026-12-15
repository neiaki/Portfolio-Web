import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ShareButtons } from "@/components/blog/share-buttons";

// Test ini mengunci perbaikan P2 wave-15: label Share/Copy/Copied
// kini lewat next-intl (common.share/copyLink/copied), bukan hardcoded
// Inggris yang bocor ke halaman /id.
vi.mock("@/lib/i18n-client", () => ({
  useTranslations: () => (key: string) =>
    ({
      share: "Share:",
      copyLink: "Copy link",
      copied: "Copied!",
      linkCopied: "Link copied",
    })[key] ?? key,
}));

describe("ShareButtons", () => {
  it("menampilkan label share dan tautan X dengan URL ter-encode", () => {
    render(<ShareButtons title="Halo Dunia" url="https://example.com/blog/halo" />);
    expect(screen.getByText("Share:")).toBeInTheDocument();
    const href = screen.getByText("X / Twitter").closest("a")?.getAttribute("href");
    expect(href).toContain("twitter.com/intent/tweet");
    expect(href).toContain(encodeURIComponent("https://example.com/blog/halo"));
  });

  it("menyalin tautan ke clipboard dan menampilkan status tersalin", async () => {
    const writeText = vi.fn(async (_text: string) => {});
    Object.assign(navigator, { clipboard: { writeText } });
    render(<ShareButtons title="Halo" url="https://example.com/x" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByRole("button", { name: "Copied!" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("https://example.com/x");
    expect(screen.getByText("Link copied")).toBeInTheDocument();
  });
});
