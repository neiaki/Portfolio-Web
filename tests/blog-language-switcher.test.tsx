import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

// Mock Link next-intl: meniru perilaku prefix locale pada href
// (en tanpa prefix, id dengan /id) — yang diuji adalah kontrak
// komponen (href/hreflang/state), bukan machinery next-intl.
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    locale,
    children,
    scroll: _scroll,
    ...props
  }: {
    href: string;
    locale?: string;
    children: ReactNode;
    scroll?: boolean;
    hrefLang?: string;
    [key: string]: unknown;
  }) => (
    <a
      href={locale === "id" ? `/id${href}` : href}
      hrefLang={locale}
      {...props}
    >
      {children}
    </a>
  ),
}));

import { BlogLanguageSwitcher } from "@/components/blog/blog-language-switcher";

const base = {
  slug: "post-uji",
  groupLabel: "Language",
  unavailableTitle: "Translation not yet available",
  currentLabel: "current language",
};

describe("BlogLanguageSwitcher", () => {
  it("locale aktif span aria-current + sr-only; locale lain tautan hrefLang", () => {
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

  it("di halaman ID, EN menautkan kembali dan ID yang aktif", () => {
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
  });
});
