import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoadingScreen } from "@/components/ui/loading-screen";

// LoadingScreen dirender root layout di LUAR NextIntlClientProvider —
// regresi pernah terjadi saat komponen ini memakai useTranslations
// (throw di SSR, semua halaman 500). Test ini mengunci: render tanpa
// provider tidak boleh throw, label mengikuti prop locale.
describe("LoadingScreen (di luar NextIntlClientProvider)", () => {
  it("render tanpa provider dengan label Inggris secara default", () => {
    render(<LoadingScreen />);
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  });

  it("label Indonesia saat locale=id, baris terminal ikut lokal", () => {
    render(<LoadingScreen locale="id" />);
    expect(screen.getByLabelText("Memuat")).toBeInTheDocument();
    expect(screen.getByText(/memuat modul/)).toBeInTheDocument();
  });
});
