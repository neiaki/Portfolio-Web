import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TagBrandIcon, TagChip } from "@/components/blog/tag-chip";

describe("TagBrandIcon / TagChip", () => {
  it("TypeScript: ikon SVG berwarna official + border chip ter-tint brand", () => {
    const { container } = render(<TagChip tag="TypeScript" />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("style") ?? "").toContain("color:");
    const badge = container.firstElementChild as HTMLElement;
    expect(badge.style.borderColor).toBeTruthy();
  });

  it("normalisasi trim + kapital: NEXT.JS tetap dapat ikon currentColor", () => {
    const { container } = render(<TagBrandIcon tag="  NEXT.JS " />);
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("tag tak dikenal tidak merender ikon", () => {
    const { container } = render(<TagBrandIcon tag="Dotfiles" />);
    expect(container.querySelector("svg")).toBeNull();
  });
});
