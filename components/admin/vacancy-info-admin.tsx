"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, BadgeInfo, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";
import { VacancyInfoCard, VacancyInfoIconBadge } from "@/components/vacancies/vacancy-info-card";
import {
  DEFAULT_VACANCY_INFO,
  VACANCY_INFO_ICONS,
  VACANCY_INFO_LIMITS as L,
  visibleVacancyInfo,
  type VacancyInfo,
  type VacancyInfoIcon,
} from "@/lib/vacancy-info-types";

const fieldClass =
  "rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";
const inputClass = `w-full ${fieldClass}`;

const smallButton = "rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30";
const deleteButton =
  "rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-30 dark:text-red-400 dark:hover:bg-red-950/40";
const addButton =
  "inline-flex items-center gap-1.5 rounded-md border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50";

const ICON_LABELS: Record<VacancyInfoIcon, string> = {
  "map-pin": "Адрес",
  building: "Офис",
  clock: "Время",
  calendar: "Срок",
  dumbbell: "Спорт",
  languages: "Языки",
  gift: "Подарок",
  trophy: "Награда",
  medical: "Медицина",
  graduation: "Обучение",
  heart: "Забота",
  coffee: "Кофе",
  laptop: "Ноутбук",
  wallet: "Деньги",
  star: "Звезда",
  sparkles: "Искры",
};

interface DraftItem {
  key: number;
  icon: VacancyInfoIcon;
  title: string;
  text: string;
}

interface DraftGroup {
  key: number;
  title: string;
  items: DraftItem[];
}

function shifted<T>(list: T[], index: number, shift: -1 | 1): T[] {
  const target = index + shift;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function summaryOf(info: VacancyInfo, saved: boolean): string {
  const visible = visibleVacancyInfo(info);
  if (!info.show) return "Сейчас блок скрыт.";
  if (!visible) return "Сейчас блок пустой — на странице его нет.";
  if (!saved) return "Сейчас на странице текст по умолчанию — с объявления о вакансии.";
  const items = visible.groups.reduce((sum, group) => sum + group.items.length, 0);
  return `Сейчас на странице: групп — ${visible.groups.length}, пунктов — ${items}.`;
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
  const showToast = useToast();
  const nextKey = useRef(1);
  const toDraft = (info: VacancyInfo): DraftGroup[] =>
    info.groups.map((group) => ({
      key: nextKey.current++,
      title: group.title,
      items: group.items.map((item) => ({ key: nextKey.current++, icon: item.icon, title: item.title, text: item.text })),
    }));

  const [current, setCurrent] = useState(initial);
  const [saved, setSaved] = useState(initiallySaved);
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(initial.show);
  const [intro, setIntro] = useState(initial.intro);
  const [groups, setGroups] = useState<DraftGroup[]>(() => toDraft(initial));
  const [preview, setPreview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const draft: VacancyInfo = {
    show,
    intro: intro.trim(),
    groups: groups.map((group) => ({
      title: group.title.trim(),
      items: group.items.map((item) => ({ icon: item.icon, title: item.title.trim(), text: item.text.trim() })),
    })),
  };

  function updateGroup(key: number, patch: Partial<Omit<DraftGroup, "key" | "items">>) {
    setGroups((list) => list.map((group) => (group.key === key ? { ...group, ...patch } : group)));
  }

  function updateItems(groupKey: number, change: (items: DraftItem[]) => DraftItem[]) {
    setGroups((list) => list.map((group) => (group.key === groupKey ? { ...group, items: change(group.items) } : group)));
  }

  function updateItem(groupKey: number, itemKey: number, patch: Partial<Omit<DraftItem, "key">>) {
    updateItems(groupKey, (items) => items.map((item) => (item.key === itemKey ? { ...item, ...patch } : item)));
  }

  function removeGroup(group: DraftGroup) {
    const named = group.title.trim() ? ` «${group.title.trim()}»` : "";
    if (!confirm(`Удалить группу${named} со всеми пунктами?`)) return;
    setGroups((list) => list.filter((item) => item.key !== group.key));
  }

  function resetToDefault() {
    if (!confirm("Заменить всё в форме текстом по умолчанию (с объявления о вакансии)? На странице он появится после «Сохранить».")) {
      return;
    }
    setShow(DEFAULT_VACANCY_INFO.show);
    setIntro(DEFAULT_VACANCY_INFO.intro);
    setGroups(toDraft(DEFAULT_VACANCY_INFO));
    setError(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSaving(true);
    const res = await fetch("/api/admin/vacancies/info", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    }).catch(() => null);
    setIsSaving(false);
    if (!res || !res.ok) {
      const body = res ? await res.json().catch(() => null) : null;
      setError(body?.error ?? "Не удалось сохранить");
      return;
    }
    const { info } = (await res.json()) as { info: VacancyInfo };
    setCurrent(info);
    setSaved(true);
    setShow(info.show);
    setIntro(info.intro);
    setGroups(toDraft(info));
    showToast("Условия работы сохранены", "success");
  }

  const previewInfo = visibleVacancyInfo(draft);

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <BadgeInfo className="h-4 w-4 text-brand-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-gray-900">Условия работы на странице вакансий</h2>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Блок «{previewTitle}» справа от списка вакансий (на телефоне — под ним): вводная фраза и группы пунктов со
            значками. Виден, даже когда открытых вакансий нет.
          </p>
          <p className="mt-1 text-xs font-medium text-gray-700">{summaryOf(current, saved)}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
        >
          {open ? "Свернуть" : "Изменить"}
        </button>
      </div>

      {open && (
        <form onSubmit={save} className="mt-4 space-y-4 border-t border-gray-100 pt-4">
          {preview ? (
            <div className="max-w-xs">
              {previewInfo ? (
                <VacancyInfoCard info={previewInfo} title={previewTitle} />
              ) : (
                <p className="text-sm italic text-gray-500">
                  {show ? "Блок пустой — на странице его не будет." : "Блок скрыт — на странице его не будет."}
                </p>
              )}
            </div>
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
                Показывать блок на странице вакансий
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-gray-500">Вводная фраза (необязательно)</span>
                <textarea
                  value={intro}
                  onChange={(e) => setIntro(e.target.value)}
                  rows={2}
                  maxLength={L.intro}
                  className={inputClass}
                />
              </label>

              {groups.map((group, groupIndex) => (
                <div
                  key={group.key}
                  role="group"
                  aria-label={`Группа ${groupIndex + 1}`}
                  className="space-y-3 rounded-lg border border-gray-200 p-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium uppercase tracking-wide text-gray-500">
                      Группа {groupIndex + 1}
                    </span>
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setGroups((list) => shifted(list, groupIndex, -1))}
                        disabled={groupIndex === 0}
                        aria-label="Группу выше"
                        className={smallButton}
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setGroups((list) => shifted(list, groupIndex, 1))}
                        disabled={groupIndex === groups.length - 1}
                        aria-label="Группу ниже"
                        className={smallButton}
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeGroup(group)}
                        aria-label="Удалить группу"
                        className={deleteButton}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <input
                    value={group.title}
                    onChange={(e) => updateGroup(group.key, { title: e.target.value })}
                    placeholder="Заголовок группы: «Условия работы»"
                    aria-label={`Заголовок группы ${groupIndex + 1}`}
                    maxLength={L.title}
                    className={`${inputClass} font-medium`}
                    required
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
                            aria-label="Значок"
                            className={`${fieldClass} w-32 shrink-0`}
                          >
                            {VACANCY_INFO_ICONS.map((icon) => (
                              <option key={icon} value={icon}>
                                {ICON_LABELS[icon]}
                              </option>
                            ))}
                          </select>
                          <input
                            value={item.title}
                            onChange={(e) => updateItem(group.key, item.key, { title: e.target.value })}
                            placeholder="Заголовок: Офис, График..."
                            aria-label="Заголовок пункта"
                            maxLength={L.title}
                            className={`${fieldClass} min-w-[10rem] flex-1`}
                            required
                          />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateItems(group.key, (items) => shifted(items, itemIndex, -1))}
                              disabled={itemIndex === 0}
                              aria-label="Пункт выше"
                              className={smallButton}
                            >
                              <ArrowUp className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateItems(group.key, (items) => shifted(items, itemIndex, 1))}
                              disabled={itemIndex === group.items.length - 1}
                              aria-label="Пункт ниже"
                              className={smallButton}
                            >
                              <ArrowDown className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateItems(group.key, (items) => items.filter((x) => x.key !== item.key))}
                              disabled={group.items.length === 1}
                              aria-label="Удалить пункт"
                              title={
                                group.items.length === 1
                                  ? "В группе нужен хотя бы один пункт — удалите группу целиком"
                                  : undefined
                              }
                              className={deleteButton}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <textarea
                          value={item.text}
                          onChange={(e) => updateItem(group.key, item.key, { text: e.target.value })}
                          placeholder="Текст: «5/2, с 09:00 до 18:00»"
                          aria-label="Текст пункта"
                          rows={2}
                          maxLength={L.text}
                          className={inputClass}
                          required
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateItems(group.key, (items) => [
                        ...items,
                        { key: nextKey.current++, icon: "star", title: "", text: "" },
                      ])
                    }
                    disabled={group.items.length >= L.items}
                    className={addButton}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Добавить пункт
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
                      items: [{ key: nextKey.current++, icon: "star", title: "", text: "" }],
                    },
                  ])
                }
                disabled={groups.length >= L.groups}
                className={addButton}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Добавить группу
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
              {isSaving ? "Сохранение..." : "Сохранить"}
            </button>
            <button
              type="button"
              onClick={() => setPreview((value) => !value)}
              className="rounded-md px-4 py-2 text-sm text-brand-700 hover:bg-gray-100 dark:text-brand-300"
            >
              {preview ? "Редактировать" : "Предпросмотр"}
            </button>
            <button
              type="button"
              onClick={resetToDefault}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 sm:ml-auto"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Вернуть текст по умолчанию
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
