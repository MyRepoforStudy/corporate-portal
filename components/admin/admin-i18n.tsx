"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import type { AdminDictionary } from "@/lib/i18n/admin/ru";
import { adminRu } from "@/lib/i18n/admin/ru";

interface AdminI18n {
  locale: Locale;
  t: AdminDictionary;
}

const AdminI18nContext = createContext<AdminI18n | null>(null);

/**
 * The admin panel's texts in the user's language, given once by app/(portal)/admin/layout.tsx (a layout is not
 * fetched again while moving between the admin pages, so the dictionary travels to the browser once).
 */
export function AdminI18nProvider({ locale, t, children }: AdminI18n & { children: ReactNode }) {
  return <AdminI18nContext.Provider value={{ locale, t }}>{children}</AdminI18nContext.Provider>;
}

/** The admin texts and the language. Outside the provider (tests, stands) - Russian. */
export function useAdminI18n(): AdminI18n {
  return useContext(AdminI18nContext) ?? { locale: "ru", t: adminRu };
}
