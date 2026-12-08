import { z } from "zod";
import { CONTENT_LOCALES, type Translations } from "@/lib/i18n/content";

/**
 * The `translations` of a row, as the admin forms send them: for Kazakh and Korean, any of the given fields with
 * its length limit. Empty texts and empty languages are dropped, so the stored JSON holds only real translations.
 * Not sent at all = undefined, so an update that does not touch translations (a quick rename) keeps the stored ones;
 * null or {} = no translations (the page shows Russian everywhere).
 */
export function translationsSchema(limits: Record<string, number>) {
  const fields = z.object(
    Object.fromEntries(
      Object.entries(limits).map(([field, max]) => [
        field,
        z.string().max(max, `Перевод: не больше ${max} символов`).optional().nullable(),
      ])
    )
  );
  return z
    .object(Object.fromEntries(CONTENT_LOCALES.map((lang) => [lang, fields.optional().nullable()])))
    .optional()
    .nullable()
    .transform((value): Translations | undefined => {
      if (value === undefined) return undefined;
      const result: Translations = {};
      for (const lang of CONTENT_LOCALES) {
        const entry = (value?.[lang] ?? {}) as Record<string, string | null | undefined>;
        const kept: Record<string, string> = {};
        for (const [field, text] of Object.entries(entry)) {
          const trimmed = text?.trim();
          if (trimmed) kept[field] = trimmed;
        }
        if (Object.keys(kept).length > 0) result[lang] = kept;
      }
      return result;
    });
}
