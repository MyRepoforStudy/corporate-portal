"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, BadgeInfo, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";
import { VacancyInfoCard, VacancyInfoIconBadge } from "@/components/vacancies/vacancy-info-card";
import {
  DEFAULT_VACANCY_INFO,
  VACANCY_INFO_ICONS,
  VACANCY_INFO_LIMITS as L,
  localizeVacancyInfo,
  visibleVacancyInfo,
  type VacancyInfo,
  type VacancyInfoIcon,
} from "@/lib/vacancy-info-types";
import { fill } from "@/lib/i18n/format";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";

const fieldClass =
  "rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";
const inputClass = `w-full ${fieldClass}`;

const smallButton = "rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30";
const deleteButton =
  "rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-30 dark:text-red-400 dark:hover:bg-red-950/40";
const addButton =
  "inline-flex items-center gap-1.5 rounded-md border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50";

interface DraftItem {
  key: number;
  icon: VacancyInfoIcon;
  title: string;
  text: string;
  translations: Translations;
}

interface DraftGroup {
  key: number;
  title: string;
  items: DraftItem[];
  translations: Translations;
}

function shifted<T>(list: T[], index: number, shift: -1 | 1): T[] {
  const target = index + shift;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** All translations of the form merged, only for the dots on the language tabs. */
function mergedTranslations(introTranslations: Translations, groups: DraftGroup[]): Translations {
  const all: Translations = {};
  const add = (translations: Translations, prefix: string) => {
    for (const [code, fields] of Object.entries(translations) as [keyof Translations, Record<string, string>][]) {
      const own = { ...(all[code] ?? {}) };
      for (const [field, text] of Object.entries(fields)) own[`${prefix}${field}`] = text;
      all[code] = own;
    }
  };
  add(introTranslations, "");
  groups.forEach((group, g) => {
    add(group.translations, `g${g}.`);
    group.items.forEach((item, i) => add(item.translations, `g${g}.i${i}.`));
  });
  return all;
}

/**
 * Admin -> Вакансии -> «Условия работы на странице вакансий» (HR and admin): the «Работа в БНК» block next to the
 * job list. Until it is saved the page shows the text of the vacancy poster (DEFAULT_VACANCY_INFO).
 */
export function VacancyInfoAdmin({
  initial,
  saved: initiallySaved,
  previewTitle,
}: {
  initial: VacancyInfo;
  saved: boolean;
  /** The heading of the block in the current language ("Работа в БНК"). */
  previewTitle: string;
}) {
  const { t } = useAdminI18n();
  const showToast = useToast();
  const nextKey = useRef(1);
  const toDraft = (info: VacancyInfo): DraftGroup[] =>
    info.groups.map((group) => ({
      key: nextKey.current++,
      title: group.title,
      translations: readTranslations(group.translations),
      items: group.items.map((item) => ({
        key: nextKey.current++,
        icon: item.icon,
        title: item.title,
        text: item.text,
        translations: readTranslations(item.translations),
      })),
    }));

  const [current, setCurrent] = useState(initial);
  const [saved, setSaved] = useState(initiallySaved);
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(initial.show);
  const [intro, setIntro] = useState(initial.intro);
  const [introTranslations, setIntroTranslations] = useState<Translations>(() => readTranslations(initial.translations));
  const [groups, setGroups] = useState<DraftGroup[]>(() => toDraft(initial));
  const [lang, setLang] = useState<EditLang>("ru");
  const [preview, setPreview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const draft: VacancyInfo = {
    show,
    intro: intro.trim(),
    translations: introTranslations,
    groups: groups.map((group) => ({
      title: group.title.trim(),
      translations: group.translations,
      items: group.items.map((item) => ({
        icon: item.icon,
        title: item.title.trim(),
        text: item.text.trim(),
        translations: item.translations,
      })),
    })),
  };

  function summaryOf(info: VacancyInfo, isSaved: boolean): string {
    const visible = visibleVacancyInfo(info);
    if (!info.show) return t.vacancyInfo.hidden;
    if (!visible) return t.vacancyInfo.emptyNow;
    if (!isSaved) return t.vacancyInfo.defaultNow;
    const items = visible.groups.reduce((sum, group) => sum + group.items.length, 0);
    return fill(t.vacancyInfo.summary, { groups: visible.groups.length, items });
  }

  function updateGroup(key: number, patch: Partial<Omit<DraftGroup, "key" | "items">>) {
    setGroups((list) => list.map((group) => (group.key === key ? { ...group, ...patch } : group)));
  }

  function updateItems(groupKey: number, change: (items: DraftItem[]) => DraftItem[]) {
    setGroups((list) => list.map((group) => (group.key === groupKey ? { ...group, items: change(group.items) } : group)));
  }

  function updateItem(groupKey: number, itemKey: number, patch: Partial<Omit<DraftItem, "key">>) {
    updateItems(groupKey, (items) => items.map((item) => (item.key === itemKey ? { ...item, ...patch } : item)));
  }

  /** A text of the form on the current language tab: the Russian value or its translation. */
  function textPatch<T extends { translations: Translations }>(
    row: T,
    field: "title" | "text",
    text: string
  ): Partial<T> {
    if (lang === "ru") return { [field]: text } as Partial<T>;
    return { translations: withTranslation(row.translations, lang, field, text) } as Partial<T>;
  }

  function removeGroup(group: DraftGroup) {
    const named = group.title.trim() ? ` «${group.title.trim()}»` : "";
    if (!confirm(fill(t.vacancyInfo.confirmDeleteGroup, { name: named }))) return;
    setGroups((list) => list.filter((item) => item.key !== group.key));
  }

  function resetToDefault() {
    if (!confirm(t.vacancyInfo.confirmReset)) return;
    setShow(DEFAULT_VACANCY_INFO.show);
    setIntro(DEFAULT_VACANCY_INFO.intro);
    setIntroTranslations(readTranslations(DEFAULT_VACANCY_INFO.translations));
    setGroups(toDraft(DEFAULT_VACANCY_INFO));
    setError(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (groups.some((group) => !group.title.trim() || group.items.some((item) => !item.title.trim() || !item.text.trim()))) {
      // The Russian texts are the required ones; the form may be on another language's tab.
      setLang("ru");
      setPreview(false);
      return;
    }
    setIsSaving(true);
    const res = await fetch("/api/admin/vacancies/info", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    }).catch(() => null);
    setIsSaving(false);
    if (!res || !res.ok) {
      const body = res ? await res.json().catch(() => null) : null;
      setError(body?.error ?? t.common.saveFailed);
      return;
    }
    const { info } = (await res.json()) as { info: VacancyInfo };
    setCurrent(info);
    setSaved(true);
    setShow(info.show);
    setIntro(info.intro);
    setIntroTranslations(readTranslations(info.translations));
    setGroups(toDraft(info));
    showToast(t.vacancyInfo.saved, "success");
  }

  const previewInfo = visibleVacancyInfo(localizeVacancyInfo(draft, lang));
  const iconLabel = (icon: VacancyInfoIcon) => t.vacancyInfo.icons[icon] ?? icon;

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <BadgeInfo className="h-4 w-4 text-brand-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-gray-900">{t.vacancyInfo.title}</h2>
          </div>
          <p className="mt-1 text-xs text-gray-500">{fill(t.vacancyInfo.hint, { title: previewTitle })}</p>
          <p className="mt-1 text-xs font-medium text-gray-700">{summaryOf(current, saved)}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
        >
          {open ? t.vacancyInfo.collapse : t.common.edit}
        </button>
      </div>

      {open && (
        <form onSubmit={save} className="mt-4 space-y-4 border-t border-gray-100 pt-4">
          <LangTabs value={lang} onChange={setLang} translations={mergedTranslations(introTranslations, groups)} />
          {preview ? (
            <div className="max-w-xs">
              {previewInfo ? (
                <VacancyInfoCard info={previewInfo} title={previewTitle} />
              ) : (
                <p className="text-sm italic text-gray-500">
                  {show ? t.vacancyInfo.previewEmpty : t.vacancyInfo.previewHidden}
                </p>
              )}
            </div>
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
                {t.vacancyInfo.show}
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-gray-500">{t.vacancyInfo.intro}</span>
                <textarea
                  value={langValue(introTranslations, lang, "intro", intro)}
                  onChange={(e) =>
                    lang === "ru"
                      ? setIntro(e.target.value)
                      : setIntroTranslations(withTranslation(introTranslations, lang, "intro", e.target.value))
                  }
                  placeholder={lang === "ru" ? undefined : intro}
                  rows={2}
                  maxLength={L.intro}
                  className={inputClass}
                />
              </label>

              {groups.map((group, groupIndex) => (
                <div
                  key={group.key}
                  role="group"
                  aria-label={fill(t.vacancyInfo.group, { n: groupIndex + 1 })}
                  className="space-y-3 rounded-lg border border-gray-200 p-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium uppercase tracking-wide text-gray-500">
                      {fill(t.vacancyInfo.group, { n: groupIndex + 1 })}
                    </span>
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setGroups((list) => shifted(list, groupIndex, -1))}
                        disabled={groupIndex === 0}
                        aria-label={t.vacancyInfo.groupUp}
                        className={smallButton}
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setGroups((list) => shifted(list, groupIndex, 1))}
                        disabled={groupIndex === groups.length - 1}
                        aria-label={t.vacancyInfo.groupDown}
                        className={smallButton}
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeGroup(group)}
                        aria-label={t.vacancyInfo.deleteGroup}
                        className={deleteButton}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <input
                    value={langValue(group.translations, lang, "title", group.title)}
                    onChange={(e) => updateGroup(group.key, textPatch(group, "title", e.target.value))}
                    placeholder={lang === "ru" || !group.title ? t.vacancyInfo.groupTitle : group.title}
                    aria-label={fill(t.vacancyInfo.groupTitleLabel, { n: groupIndex + 1 })}
                    maxLength={L.title}
                    className={`${inputClass} font-medium`}
                    required={lang === "ru"}
                  />

                  <div className="space-y-2">
                    {group.items.map((item, itemIndex) => (
                      <div key={item.key} className="space-y-2 rounded-md bg-gray-50 p-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <VacancyInfoIconBadge icon={item.icon} />
                          <select
                            value={item.icon}
                            onChange={(e) =>
                              updateItem(group.key, item.key, { icon: e.target.value as VacancyInfoIcon })
                            }
                            aria-label={t.vacancyInfo.icon}
                            className={`${fieldClass} w-32 shrink-0`}
                          >
                            {VACANCY_INFO_ICONS.map((icon) => (
                              <option key={icon} value={icon}>
                                {iconLabel(icon)}
                              </option>
                            ))}
                          </select>
                          <input
                            value={langValue(item.translations, lang, "title", item.title)}
                            onChange={(e) => updateItem(group.key, item.key, textPatch(item, "title", e.target.value))}
                            placeholder={lang === "ru" || !item.title ? t.vacancyInfo.itemTitle : item.title}
                            aria-label={t.vacancyInfo.itemTitleLabel}
                            maxLength={L.title}
                            className={`${fieldClass} min-w-[10rem] flex-1`}
                            required={lang === "ru"}
                          />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateItems(group.key, (items) => shifted(items, itemIndex, -1))}
                              disabled={itemIndex === 0}
                              aria-label={t.vacancyInfo.itemUp}
                              className={smallButton}
                            >
                              <ArrowUp className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateItems(group.key, (items) => shifted(items, itemIndex, 1))}
                              disabled={itemIndex === group.items.length - 1}
                              aria-label={t.vacancyInfo.itemDown}
                              className={smallButton}
                            >
                              <ArrowDown className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateItems(group.key, (items) => items.filter((x) => x.key !== item.key))}
                              disabled={group.items.length === 1}
                              aria-label={t.vacancyInfo.deleteItem}
                              title={group.items.length === 1 ? t.vacancyInfo.lastItem : undefined}
                              className={deleteButton}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <textarea
                          value={langValue(item.translations, lang, "text", item.text)}
                          onChange={(e) => updateItem(group.key, item.key, textPatch(item, "text", e.target.value))}
                          placeholder={lang === "ru" || !item.text ? t.vacancyInfo.itemText : item.text}
                          aria-label={t.vacancyInfo.itemTextLabel}
                          rows={2}
                          maxLength={L.text}
                          className={inputClass}
                          required={lang === "ru"}
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateItems(group.key, (items) => [
                        ...items,
                        { key: nextKey.current++, icon: "star", title: "", text: "", translations: {} },
                      ])
                    }
                    disabled={group.items.length >= L.items}
                    className={addButton}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {t.vacancyInfo.addItem}
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setGroups((list) => [
                    ...list,
                    {
                      key: nextKey.current++,
                      title: "",
                      translations: {},
                      items: [{ key: nextKey.current++, icon: "star", title: "", text: "", translations: {} }],
                    },
                  ])
                }
                disabled={groups.length >= L.groups}
                className={addButton}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t.vacancyInfo.addGroup}
              </button>
            </>
          )}

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {isSaving ? t.common.saving : t.common.save}
            </button>
            <button
              type="button"
              onClick={() => setPreview((value) => !value)}
              className="rounded-md px-4 py-2 text-sm text-brand-700 hover:bg-gray-100 dark:text-brand-300"
            >
              {preview ? t.common.editText : t.common.preview}
            </button>
            <button
              type="button"
              onClick={resetToDefault}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 sm:ml-auto"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t.vacancyInfo.resetDefault}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
