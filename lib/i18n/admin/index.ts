import type { Locale } from "@/lib/i18n";
import { adminRu, type AdminDictionary } from "./ru";
import { adminKk } from "./kk";
import { adminKo } from "./ko";

const dictionaries: Record<Locale, AdminDictionary> = { ru: adminRu, kk: adminKk, ko: adminKo };

/** The admin panel's texts in one language (only the admin pages load them). */
export function getAdminDictionary(locale: Locale): AdminDictionary {
  return dictionaries[locale];
}

export type { AdminDictionary };
