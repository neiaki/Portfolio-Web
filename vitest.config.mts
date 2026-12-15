import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text-summary"],
      include: ["src/**/*.{ts,tsx}"],
      // Modul server-only dengan `import type` membuat parser remap
      // coverage v8 gagal (PARSE_ERROR) — mereka memang tidak bisa
      // diimpor lingkungan test, jadi dikeluarkan dari denominator.
      exclude: [
        "src/lib/supabase/**",
        "src/lib/api-cache.ts",
        "src/lib/github.ts",
      ],
      // Lantai regresi dari baseline terukur (diskon kecil): CI gagal
      // bila coverage turun di bawah ini, bukan target ideal.
      thresholds: {
        statements: 14,
        branches: 13,
        functions: 12,
        lines: 14,
      },
    },
  },
});
