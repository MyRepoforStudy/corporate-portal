"use client";

import { EDIT_LANGS, hasTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useI18n } from "@/components/i18n-provider";

/**
 * Русский / Қазақша / 한국어 above the text fields of an admin form: the fields below show the language picked here.
 * Russian is the row's own text (required); the other two are translations, optional - an empty one shows Russian.
 * A dot marks a language that already has some translation of `fields`.
 */
export function LangTabs({
  value,
  onChange,
  translations,
  fields,
  className = "",
}: {
  value: EditLang;
  onChange: (lang: EditLang) => void;
  translations: Translations;
  /** The translatable fields of this form (for the dot); all fields when omitted. */
  fields?: readonly string[];
  className?: string;
}) {
  const t = useI18n().dict;

  return (
    <div className={className}>
      {/* The picked language is red with white text, like the other chips of the portal: gray and white follow the
          theme (they flip in dark mode), so a white-on-gray "selected" look disappears in one theme or the other. */}
      <div role="tablist" aria-label={t.langTabs.label} className="inline-flex gap-0.5 rounded-md border border-gray-200 bg-gray-50 p-0.5">
        {EDIT_LANGS.map((lang) => {
          const active = lang === value;
          const filled = lang !== "ru" && hasTranslation(translations, lang, fields);
          return (
            <button
              key={lang}
              type="button"
              role="tab"
              aria-selected={active}
              data-lang={lang}
              onClick={() => onChange(lang)}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition-colors ${
                active ? "bg-brand-600 text-white shadow-sm" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              {t.langTabs[lang]}
              {filled && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#ffffff]" : "bg-green-500"}`}
                  title={t.langTabs.translated}
                  aria-label={t.langTabs.translated}
                />
              )}
            </button>
          );
        })}
      </div>
      {value !== "ru" && <p className="mt-1 text-xs text-gray-500">{t.langTabs.hint}</p>}
    </div>
  );
}
