"use client";

import { EDIT_LANGS, langValue, withTranslation, type Translations } from "@/lib/i18n/content";
import { useI18n } from "@/components/i18n-provider";

/**
 * One short text (a name, a title) in all three languages side by side: Russian (the row's own column, required)
 * and the Kazakh and Korean translations (optional - an empty one shows Russian). For long texts use LangTabs.
 */
export function TriLangInput({
  field,
  russian,
  translations,
  onRussian,
  onTranslations,
  maxLength,
  required = true,
  placeholder,
  autoFocus,
  className = "",
}: {
  field: string;
  russian: string;
  translations: Translations;
  onRussian: (text: string) => void;
  onTranslations: (translations: Translations) => void;
  maxLength?: number;
  required?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
}) {
  const t = useI18n().dict;

  return (
    <div className={`grid grid-cols-3 gap-2 ${className}`}>
      {EDIT_LANGS.map((lang) => (
        <label key={lang} className="block min-w-0">
          <span className="mb-0.5 block text-[11px] font-medium text-gray-500">{t.langTabs[lang]}</span>
          <input
            type="text"
            data-lang={lang}
            value={langValue(translations, lang, field, russian)}
            onChange={(e) =>
              lang === "ru"
                ? onRussian(e.target.value)
                : onTranslations(withTranslation(translations, lang, field, e.target.value))
            }
            maxLength={maxLength}
            required={lang === "ru" && required}
            autoFocus={autoFocus && lang === "ru"}
            placeholder={lang === "ru" ? placeholder : russian || placeholder}
            className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-900"
          />
        </label>
      ))}
    </div>
  );
}
