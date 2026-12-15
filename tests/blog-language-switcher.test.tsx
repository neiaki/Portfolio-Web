import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BlogLanguageSwitcher } from "@/components/blog/blog-language-switcher";

const pushMock = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

const base = {
  slug: "post-uji",
  groupLabel: "Language",
  unavailableTitle: "Translation not yet available",
  currentLabel: "current language",
};

describe("BlogLanguageSwitcher", () => {
  it("UI Inggris: konten ID lewat sufiks di URL yang sama, klik kiri = push lunak tanpa cookie locale", () => {
    pushMock.mockClear();
    const { container } = render(
      <BlogLanguageSwitcher
        {...base}
        uiLocale="en"
        activeLocale="en"
        availableLocales={["en", "id"]}
      />,
    );
    const current = container.querySelector('[aria-current="true"]');
    expect(current).toHaveTextContent("EN");
    expect(current).toHaveTextContent("current language");
    expect(
      screen.queryByRole("link", { name: "English" }),
    ).not.toBeInTheDocument();

    const link = screen.getByRole("link", { name: "Bahasa Indonesia" });
    // UI tetap Inggris: target bersufiks /id pada path yang sama.
    expect(link).toHaveAttribute("href", "/blog/post-uji/id");
    expect(link).toHaveAttribute("hreflang", "id");

    fireEvent.click(link);
    expect(pushMock).toHaveBeenCalledWith("/blog/post-uji/id", { scroll: false });
    // UI locale TIDAK disentuh: tanpa cookie NEXT_LOCALE. Scroll
    // disimpan di kunci sesi khusus artikel (jsdom scrollY=0) untuk
    // dipulihkan efek switcher di halaman varian.
    expect(document.cookie).not.toContain("NEXT_LOCALE");
    expect(sessionStorage.getItem("scroll-article:/blog/post-uji/id")).toBe("0");
  });

  it("konten ID aktif di UI Inggris: EN menautkan ke URL default tanpa sufiks", () => {
    const { container } = render(
      <BlogLanguageSwitcher
        {...base}
        uiLocale="en"
        activeLocale="id"
        availableLocales={["en", "id"]}
      />,
    );
    expect(container.querySelector('[aria-current="true"]')).toHaveTextContent(
      "ID",
    );
    const link = screen.getByRole("link", { name: "English" });
    expect(link).toHaveAttribute("href", "/blog/post-uji");
    expect(link).toHaveAttribute("hreflang", "en");
  });

  it("UI Indonesia: konten EN lewat sufiks /en di bawah prefix /id", () => {
    const { container } = render(
      <BlogLanguageSwitcher
        {...base}
        uiLocale="id"
        activeLocale="id"
        availableLocales={["en", "id"]}
      />,
    );
    expect(container.querySelector('[aria-current="true"]')).toHaveTextContent(
      "ID",
    );
    const link = screen.getByRole("link", { name: "English" });
    expect(link).toHaveAttribute("href", "/id/blog/post-uji/en");
    expect(link).toHaveAttribute("hreflang", "en");
  });

  it("locale tanpa varian terbit disabled dengan alasan sr-only", () => {
    render(
      <BlogLanguageSwitcher
        {...base}
        uiLocale="en"
        activeLocale="en"
        availableLocales={["en"]}
      />,
    );
    const disabled = screen.getByText(/Translation not yet available/);
    expect(disabled.closest("[aria-disabled]")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(
      screen.queryByRole("link", { name: "Bahasa Indonesia" }),
    ).not.toBeInTheDocument();
  });
});
