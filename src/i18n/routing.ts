import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "id"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  // Cookie locale dari middleware wajib Secure di production (HTTPS);
  // switcher client menyetel flag yang sama secara kondisional per protokol.
  localeCookie: {
    name: "NEXT_LOCALE",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  },
});
