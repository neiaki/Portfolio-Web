"use client";

// i18n client minimal pengganti runtime next-intl di bundle browser
// (~38KB gz). Server tetap memakai next-intl/server (getTranslations);
// provider ini hanya menerima messages+locale yang sudah di-resolve
// server layout. API yang didukung: useTranslations(ns).t(key, params)
// dengan interpolasi {param} sederhana, t.raw(key) untuk array mentah
// (roles hero), useLocale(), dan Link berprefix locale untuk href
// string. Semua komponen client di repo hanya memakaisubset ini
// (terverifikasi: tanpa ICU plural/select/rich di sisi client).
import { createContext, useContext, type AnchorHTMLAttributes, type ReactNode } from "react";
import NextLink, { type LinkProps } from "next/link";

type Messages = Record<string, unknown>;
type CtxValue = { locale: string; messages: Messages };

const I18nCtx = createContext<CtxValue | null>(null);

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: string;
  messages: Messages;
  children: ReactNode;
}) {
  return <I18nCtx.Provider value={{ locale, messages }}>{children}</I18nCtx.Provider>;
}

export function useLocale(): string {
  return useContext(I18nCtx)?.locale ?? "en";
}

export type TranslationParams = Record<string, string | number | boolean>;

export type Translator = {
  (key: string, params?: TranslationParams): string;
  raw: (key: string) => unknown;
};

export function useTranslations(namespace?: string): Translator {
  const ctx = useContext(I18nCtx);
  const lookup = (key: string): unknown => {
    const full = namespace ? `${namespace}.${key}` : key;
    let v: unknown = ctx?.messages;
    for (const part of full.split(".")) {
      if (v == null || typeof v !== "object") return undefined;
      v = (v as Record<string, unknown>)[part];
    }
    return v;
  };
  const t = ((key: string, params?: TranslationParams) => {
    const v = lookup(key);
    if (typeof v !== "string") return namespace ? `${namespace}.${key}` : key;
    if (!params) return v;
    let s = v;
    for (const [k, val] of Object.entries(params)) {
      s = s.split(`{${k}}`).join(String(val));
    }
    return s;
  }) as Translator;
  t.raw = (key: string) => lookup(key);
  return t;
}

export function localizedHref(locale: string, href: string): string {
  if (locale !== "id" || !href.startsWith("/") || href.startsWith("//")) return href;
  return href === "/" ? "/id" : `/id${href}`;
}

// Pengganti Link @/i18n/navigation untuk href string: prefix locale
// id pada navigasi client; locale en tanpa prefix (as-needed).
export function Link({
  href,
  ...props
}: Omit<LinkProps, "href"> & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const locale = useLocale();
  return <NextLink href={localizedHref(locale, href)} {...props} />;
}
