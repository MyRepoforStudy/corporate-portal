"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { ru } from "@/lib/i18n/ru";

interface PortalI18n {
  locale: Locale;
  dict: Dictionary;
}

const I18nContext = createContext<PortalI18n | null>(null);

/**
 * The portal's texts in the reader's language for the client components deep in a page (dialogs, editors, pickers),
 * given once by app/(portal)/layout.tsx: a layout is not fetched again while moving between pages, so the dictionary
 * travels to the browser once. Server components keep using getDictionary().
 */
export function I18nProvider({ locale, dict, children }: PortalI18n & { children: ReactNode }) {
  return <I18nContext.Provider value={{ locale, dict }}>{children}</I18nContext.Provider>;
}

/** The portal's texts and the language. Outside the provider (the login page, tests, stands) - Russian. */
export function useI18n(): PortalI18n {
  return useContext(I18nContext) ?? { locale: "ru", dict: ru };
}
