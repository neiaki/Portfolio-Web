import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const replaceMock = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => "/blog/post-uji",
}));

import { BlogLanguageSwitcher } from "@/components/blog/blog-language-switcher";

const base = {
  groupLabel: "Language",
  unavailableTitle: "Translation not yet available",
  currentLabel: "current language",
};

describe("BlogLanguageSwitcher", () => {
  it("locale aktif span aria-current + sr-only; locale lain button replace scroll:false", () => {
    replaceMock.mockClear();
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
      screen.queryByRole("button", { name: "English" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Bahasa Indonesia" }));
    expect(replaceMock).toHaveBeenCalledWith("/blog/post-uji", {
      locale: "id",
      scroll: false,
    });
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
      screen.queryByRole("button", { name: "Bahasa Indonesia" }),
    ).not.toBeInTheDocument();
  });

  it("di halaman ID, EN button yang replace dan ID yang aktif", () => {
    replaceMock.mockClear();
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
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(replaceMock).toHaveBeenCalledWith("/blog/post-uji", {
      locale: "en",
      scroll: false,
    });
  });
});
