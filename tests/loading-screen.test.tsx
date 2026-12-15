import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { LoadingScreen } from "@/components/ui/loading-screen";

// LoadingScreen dirender root layout di LUAR NextIntlClientProvider —
// regresi pernah terjadi saat komponen ini memakai useTranslations
// (throw di SSR, semua halaman 500). Test ini mengunci: render tanpa
// provider tidak boleh throw, label mengikuti prop locale.
describe("LoadingScreen (di luar NextIntlClientProvider)", () => {
  // __booted dari mount test sebelumnya tidak boleh menyembunyikan
  // loader di test berikutnya.
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("render tanpa provider dengan label Inggris secara default", () => {
    render(<LoadingScreen />);
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  });

  it("SSR renderToString juga aman tanpa provider (jalur root layout)", () => {
    const html = renderToString(<LoadingScreen locale="id" />);
    expect(html).toContain('aria-label="Memuat"');
    expect(html).toContain("memuat modul");
  });

  it("label Indonesia saat locale=id, baris terminal ikut lokal", () => {
    render(<LoadingScreen locale="id" />);
    expect(screen.getByLabelText("Memuat")).toBeInTheDocument();
    expect(screen.getByText(/memuat modul/)).toBeInTheDocument();
  });
});
