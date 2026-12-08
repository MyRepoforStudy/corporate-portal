// Translations of what people type into the portal (news, announcements, vacancies, names of departments...).
// Every such row keeps its Russian texts in its own columns and the other languages in one JSON column
// `translations`: {"kk": {"title": "..."}, "ko": {"title": "..."}}. A missing or empty translation falls back to the
// Russian text, so a page never shows a blank where HR has not translated yet. Client-safe: no server imports.

import type { Locale } from "./index";

export type ContentLocale = "kk" | "ko";
export const CONTENT_LOCALES: ContentLocale[] = ["kk", "ko"];

/** The language a form edits: Russian (the row's own columns) or one of the translations. */
export type EditLang = "ru" | ContentLocale;
export const EDIT_LANGS: EditLang[] = ["ru", "kk", "ko"];

export type Translations = Partial<Record<ContentLocale, Record<string, string>>>;

/** The translations of a row as stored (JSON from the database), with anything malformed or empty left out. */
export function readTranslations(value: unknown): Translations {
  const result: Translations = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return result;
  for (const lang of CONTENT_LOCALES) {
    const entry = (value as Record<string, unknown>)[lang];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const fields: Record<string, string> = {};
    for (const [field, text] of Object.entries(entry as Record<string, unknown>)) {
      if (typeof text === "string" && text.trim()) fields[field] = text;
    }
    if (Object.keys(fields).length > 0) result[lang] = fields;
  }
  return result;
}

/** One text in the reader's language: its translation when there is one, the Russian text otherwise. */
export function pickText(translations: unknown, field: string, russian: string, locale: Locale): string;
export function pickText(translations: unknown, field: string, russian: string | null, locale: Locale): string | null;
export function pickText(translations: unknown, field: string, russian: string | null, locale: Locale): string | null {
  if (locale === "ru") return russian;
  return readTranslations(translations)[locale]?.[field] ?? russian;
}

/** A copy of the row with these text fields in the reader's language (Russian where there is no translation). */
export function localize<T extends { translations?: unknown }>(row: T, fields: readonly (keyof T & string)[], locale: Locale): T {
  if (locale === "ru") return row;
  const own = readTranslations(row.translations)[locale];
  if (!own) return row;
  const copy: Record<string, unknown> = { ...row };
  for (const field of fields) {
    if (own[field] !== undefined) copy[field] = own[field];
  }
  return copy as T;
}

type Named = { translations?: unknown };

/**
 * A person (an employee row, or anything with its position and/or department included) with the position title and
 * the department name in the reader's language. Rows without them pass through unchanged; null stays null.
 */
export function localizeStaff<
  T extends {
    position?: (Named & { title: string }) | null;
    department?: (Named & { name: string }) | null;
  },
>(row: T, locale: Locale): T;
export function localizeStaff<
  T extends {
    position?: (Named & { title: string }) | null;
    department?: (Named & { name: string }) | null;
  },
>(row: T | null, locale: Locale): T | null;
export function localizeStaff<
  T extends {
    position?: (Named & { title: string }) | null;
    department?: (Named & { name: string }) | null;
  },
>(row: T | null, locale: Locale): T | null {
  if (!row || locale === "ru") return row;
  const copy = { ...row };
  if (row.position) copy.position = localize(row.position, ["title"], locale);
  if (row.department) copy.department = localize(row.department, ["name"], locale);
  return copy;
}

/** A list kept as lines of one text (the directions of a department, the equipment of a room) in the reader's language. */
export function pickLines(
  translations: unknown,
  field: string,
  russian: string[],
  locale: Locale,
  /** How the translation separates the items: lines (directions) or commas (equipment, as its admin field). */
  separator: "\n" | "," = "\n"
): string[] {
  if (locale === "ru") return russian;
  const text = readTranslations(translations)[locale]?.[field];
  if (!text) return russian;
  const lines = text.split(separator).map((line) => line.trim()).filter(Boolean);
  return lines.length > 0 ? lines : russian;
}

/** A meeting room in the reader's language: its name and the list of its equipment (comma-separated translation). */
export function localizeRoom<T extends { name: string; equipment: string[]; translations?: unknown }>(room: T, locale: Locale): T {
  if (locale === "ru") return room;
  return {
    ...localize(room, ["name"], locale),
    equipment: pickLines(room.translations, "equipment", room.equipment, locale, ","),
  };
}

// --- For the forms of the admin panel ---

/** What a field shows on the current tab: the Russian value or the translation (empty when not translated yet). */
export function langValue(translations: Translations, lang: EditLang, field: string, russian: string): string {
  return lang === "ru" ? russian : translations[lang]?.[field] ?? "";
}

/** The translations with one field of one language changed (an empty text removes it: the page shows Russian). */
export function withTranslation(translations: Translations, lang: ContentLocale, field: string, text: string): Translations {
  const fields = { ...(translations[lang] ?? {}) };
  if (text.trim()) fields[field] = text;
  else delete fields[field];
  const next: Translations = { ...translations };
  if (Object.keys(fields).length > 0) next[lang] = fields;
  else delete next[lang];
  return next;
}

/** Whether a language has at least one of these fields translated (the dot on its tab). */
export function hasTranslation(translations: Translations, lang: ContentLocale, fields?: readonly string[]): boolean {
  const own = translations[lang];
  if (!own) return false;
  return fields ? fields.some((field) => own[field]?.trim()) : Object.values(own).some((text) => text.trim());
}
