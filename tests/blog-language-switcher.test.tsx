import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BlogLanguageSwitcher } from "@/components/blog/blog-language-switcher";

const base = {
  slug: "post-uji",
  groupLabel: "Language",
  unavailableTitle: "Translation not yet available",
  currentLabel: "current language",
};

describe("BlogLanguageSwitcher", () => {
  it("locale aktif span aria-current + sr-only; locale lain tautan dokumen hrefLang + set cookie", () => {
    const { container } = render(
      <BlogLanguageSwitcher
        {...base}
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
    expect(link).toHaveAttribute("href", "/id/blog/post-uji");
    expect(link).toHaveAttribute("hreflang", "id");
    // Buka di tab baru (klik tengah/menu konteks) juga menyetel cookie:
    fireEvent.contextMenu(link);
    expect(document.cookie).toContain("NEXT_LOCALE=id");
    // contextmenu tidak menyimpan scroll (hanya klik utama).
    expect(sessionStorage.getItem("scroll:/id/blog/post-uji")).toBeNull();
    fireEvent.click(link);
    expect(document.cookie).toContain("NEXT_LOCALE=id");
    expect(sessionStorage.getItem("scroll:/id/blog/post-uji")).toBe("0");
  });

  it("locale tanpa varian terbit disabled dengan alasan sr-only", () => {
    render(
      <BlogLanguageSwitcher
        {...base}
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

  it("di halaman ID, EN menautkan ke URL kanonis tanpa prefix dan ID yang aktif", () => {
    const { container } = render(
      <BlogLanguageSwitcher
        {...base}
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
    fireEvent.click(link);
    expect(document.cookie).toContain("NEXT_LOCALE=en");
  });
});
