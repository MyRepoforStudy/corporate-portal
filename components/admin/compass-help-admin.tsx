"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";
import { DepartmentHeadPicker, type EmployeeOption } from "@/components/admin/department-head-picker";
import {
  HELP_CARDS_MAX,
  HELP_PHONE_MAX,
  HELP_TEXT_MAX,
  HELP_TITLE_MAX,
  type CompassHelpSettings,
} from "@/lib/compass-help-types";
import { fill } from "@/lib/i18n/format";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";

interface DraftCard {
  key: number;
  title: string;
  employee: EmployeeOption | null;
  text: string;
  email: string;
  phone: string;
  translations: Translations;
}

interface Loaded {
  settings: CompassHelpSettings;
  saved: boolean;
  employees: EmployeeOption[];
}

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";

const FIELDS = ["title", "text"] as const;

/** Admin -> Компас новичка -> «Тебе помогут»: the contact cards new employees see on the Compass page. */
export function CompassHelpAdmin() {
  const { t } = useAdminI18n();
  const showToast = useToast();
  const nextKey = useRef(1);
  const [cards, setCards] = useState<DraftCard[] | null>(null);
  const [showManager, setShowManager] = useState(true);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<EditLang>("ru");

  function apply(loaded: Loaded) {
    const people = new Map(loaded.employees.map((person) => [person.id, person]));
    setCards(
      loaded.settings.cards.map((card) => ({
        key: nextKey.current++,
        title: card.title,
        employee: card.employeeId ? people.get(card.employeeId) ?? null : null,
        text: card.text ?? "",
        email: card.email ?? "",
        phone: card.phone ?? "",
        translations: readTranslations(card.translations),
      }))
    );
    setShowManager(loaded.settings.showManager);
    setSaved(loaded.saved);
  }

  useEffect(() => {
    fetch("/api/admin/compass-help")
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then(apply)
      .catch(() => setError(t.compass.helpLoadFailed));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update(key: number, patch: Partial<DraftCard>) {
    setCards((current) => current?.map((card) => (card.key === key ? { ...card, ...patch } : card)) ?? current);
  }

  /** The title or the text of a card on the current language tab. */
  function setText(card: DraftCard, field: (typeof FIELDS)[number], text: string) {
    if (lang === "ru") update(card.key, { [field]: text });
    else update(card.key, { translations: withTranslation(card.translations, lang, field, text) });
  }

  function move(index: number, shift: -1 | 1) {
    setCards((current) => {
      if (!current) return current;
      const target = index + shift;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function add() {
    setCards((current) => [
      ...(current ?? []),
      { key: nextKey.current++, title: "", employee: null, text: "", email: "", phone: "", translations: {} },
    ]);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!cards) return;
    if (cards.some((card) => !card.title.trim())) {
      // A card's Russian title is required; the form may be on another language's tab.
      setLang("ru");
      return;
    }
    setError(null);
    setIsSaving(true);
    const res = await fetch("/api/admin/compass-help", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        showManager,
        cards: cards.map((card) => ({
          title: card.title,
          employeeId: card.employee?.id ?? null,
          text: card.text,
          email: card.email,
          phone: card.phone,
          translations: card.translations,
        })),
      }),
    }).catch(() => null);
    setIsSaving(false);
    if (!res || !res.ok) {
      const body = res ? await res.json().catch(() => null) : null;
      setError(body?.error ?? t.common.saveFailed);
      return;
    }
    apply(await res.json());
    showToast(t.compass.helpSaved, "success");
  }

  // All cards' translations together, only for the dots on the language tabs.
  const allTranslations: Translations = {};
  for (const card of cards ?? []) {
    for (const [code, fields] of Object.entries(card.translations) as [keyof Translations, Record<string, string>][]) {
      allTranslations[code] = { ...(allTranslations[code] ?? {}), ...fields };
    }
  }

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">{t.compass.helpTitle}</h2>
        <p className="text-sm text-gray-500">{t.compass.helpSubtitle}</p>
      </div>

      {cards === null ? (
        error ? (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : (
          <p className="text-sm text-gray-500">{t.common.loading}</p>
        )
      ) : (
        <form onSubmit={handleSave} className="space-y-3">
          {!saved && (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
              {t.compass.helpDefaultNotice}
            </p>
          )}

          <LangTabs value={lang} onChange={setLang} translations={allTranslations} fields={FIELDS} />

          {cards.map((card, index) => (
            <div key={card.key} className="space-y-2 rounded-lg border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  {fill(t.compass.card, { n: index + 1 })}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={t.common.moveUp}
                    className="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === cards.length - 1}
                    aria-label={t.common.moveDown}
                    className="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCards((current) => current?.filter((item) => item.key !== card.key) ?? current)}
                    aria-label={t.compass.deleteCard}
                    className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <input
                value={langValue(card.translations, lang, "title", card.title)}
                onChange={(e) => setText(card, "title", e.target.value)}
                placeholder={lang === "ru" || !card.title ? t.compass.cardTitle : card.title}
                maxLength={HELP_TITLE_MAX}
                className={inputClass}
                required={lang === "ru"}
              />
              <div>
                <span className="mb-1 block text-xs text-gray-500">{t.compass.cardEmployee}</span>
                <DepartmentHeadPicker
                  value={card.employee}
                  onChange={(employee) => update(card.key, { employee })}
                  placeholder={t.compass.employeePlaceholder}
                />
              </div>
              <textarea
                value={langValue(card.translations, lang, "text", card.text)}
                onChange={(e) => setText(card, "text", e.target.value)}
                placeholder={lang === "ru" || !card.text ? t.compass.cardText : card.text}
                maxLength={HELP_TEXT_MAX}
                rows={2}
                className={inputClass}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="email"
                  value={card.email}
                  onChange={(e) => update(card.key, { email: e.target.value })}
                  placeholder={t.compass.cardEmail}
                  className={inputClass}
                />
                <input
                  value={card.phone}
                  onChange={(e) => update(card.key, { phone: e.target.value })}
                  placeholder={t.compass.cardPhone}
                  maxLength={HELP_PHONE_MAX}
                  className={inputClass}
                />
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={add}
            disabled={cards.length >= HELP_CARDS_MAX}
            className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.compass.addCard}
          </button>

          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={showManager}
              onChange={(e) => setShowManager(e.target.checked)}
              className="mt-0.5"
            />
            <span>{t.compass.showManager}</span>
          </label>

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={isSaving}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isSaving ? t.common.saving : t.common.save}
          </button>
        </form>
      )}
    </section>
  );
}
