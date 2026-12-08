"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Building2, Globe, Lock, Users, X } from "lucide-react";
import { KB_ACCESS_LEVELS, type KbAccessLevel } from "@/lib/kb";
import { fill } from "@/lib/i18n/format";
import { langValue, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useI18n } from "@/components/i18n-provider";
import { LangTabs } from "@/components/admin/lang-tabs";
import { KbDialog } from "@/components/kb/kb-dialog";
import { UserPicker, type PickedUser } from "@/components/kb/user-picker";
import { captionClass, dangerButton, errorClass, inputClass, primaryButton, useKbApi } from "@/components/kb/kb-client";

export interface KbDepartmentOption {
  id: string;
  /** "Правление › Департамент IT › Отдел поддержки" */
  path: string;
}

export interface KbSectionDraft {
  id?: string;
  /** The Russian title and description (the row's own columns); the other languages are in `translations`. */
  title: string;
  description: string;
  translations: Translations;
  order: number;
  access: KbAccessLevel;
  departmentIds: string[];
  users: PickedUser[];
  pagesCount?: number;
}

const ACCESS_ICONS = { ALL: Globe, DEPARTMENT: Users, SELECTED: Lock } as const;
const FIELDS = ["title", "description"] as const;

/** Adds a section to a space or changes one: its name (in three languages) and who reads it. */
export function KbSectionDialog({
  spaceId,
  spaceName,
  initial,
  departments,
  onClose,
}: {
  spaceId: string;
  spaceName: string;
  initial: KbSectionDraft;
  departments: KbDepartmentOption[];
  onClose: () => void;
}) {
  const router = useRouter();
  const { t, send } = useKbApi();
  const access = useI18n().dict.kb.access;
  const [form, setForm] = useState(initial);
  const [lang, setLang] = useState<EditLang>("ru");
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isNew = !initial.id;
  const pathOf = new Map(departments.map((department) => [department.id, department.path]));
  const needle = filter.trim().toLowerCase();
  const listed = departments.filter((department) => !needle || department.path.toLowerCase().includes(needle)).slice(0, 80);

  function toggleDepartment(id: string) {
    setForm((current) => ({
      ...current,
      departmentIds: current.departmentIds.includes(id)
        ? current.departmentIds.filter((item) => item !== id)
        : [...current.departmentIds, id],
    }));
  }

  function setText(field: (typeof FIELDS)[number], text: string) {
    setForm((current) =>
      lang === "ru"
        ? { ...current, [field]: text }
        : { ...current, translations: withTranslation(current.translations, lang, field, text) }
    );
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.title.trim().length < 2) {
      setLang("ru");
      return;
    }
    if (form.access === "SELECTED" && form.departmentIds.length + form.users.length === 0) {
      setError(t.needAudience);
      return;
    }
    setBusy(true);
    const payload = {
      title: form.title,
      description: form.description.trim() || null,
      translations: form.translations,
      order: form.order,
      access: form.access,
      allowedDepartmentIds: form.departmentIds,
      allowedUserIds: form.users.map((user) => user.id),
    };
    const result = isNew
      ? await send("POST", `/api/kb/spaces/${spaceId}/sections`, payload)
      : await send("PUT", `/api/kb/sections/${initial.id}`, payload);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onClose();
    router.refresh();
  }

  async function remove() {
    if (!initial.id) return;
    if ((initial.pagesCount ?? 0) > 0) {
      setError(t.sectionHasPages);
      return;
    }
    if (!confirm(fill(t.confirmDeleteSection, { title: initial.title }))) return;
    setBusy(true);
    const result = await send("DELETE", `/api/kb/sections/${initial.id}`);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onClose();
    router.refresh();
  }

  return (
    <KbDialog title={isNew ? fill(t.newSectionTitle, { space: spaceName }) : t.sectionTitle} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4">
        <LangTabs value={lang} onChange={setLang} translations={form.translations} fields={FIELDS} />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_6rem]">
          <label className="block">
            <span className={captionClass}>{t.name}</span>
            <input
              value={langValue(form.translations, lang, "title", form.title)}
              onChange={(event) => setText("title", event.target.value)}
              placeholder={lang === "ru" ? undefined : form.title}
              minLength={lang === "ru" ? 2 : undefined}
              maxLength={150}
              required={lang === "ru"}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={captionClass}>{t.order}</span>
            <input
              type="number"
              min={0}
              max={1000}
              value={form.order}
              onChange={(event) => setForm({ ...form, order: Number(event.target.value) || 0 })}
              className={inputClass}
            />
          </label>
        </div>
        <label className="block">
          <span className={captionClass}>{t.descriptionOptional}</span>
          <input
            value={langValue(form.translations, lang, "description", form.description)}
            onChange={(event) => setText("description", event.target.value)}
            placeholder={lang === "ru" ? undefined : form.description}
            maxLength={500}
            className={inputClass}
          />
        </label>

        <fieldset>
          <legend className={captionClass}>{t.whoSees}</legend>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup">
            {KB_ACCESS_LEVELS.map((level) => {
              const Icon = ACCESS_ICONS[level];
              const active = form.access === level;
              return (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-access={level}
                  onClick={() => setForm({ ...form, access: level })}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:bg-brand-950/40"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-medium text-gray-900">
                    <Icon className="h-4 w-4 text-brand-600" aria-hidden="true" />
                    {access[level]}
                  </span>
                  <span className="mt-1 block text-xs text-gray-500">
                    {fill(t.accessChoice[level], { name: spaceName })}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-gray-500">{t.editorsSeeAll}</p>
        </fieldset>

        {form.access === "SELECTED" && (
          <div className="space-y-4 rounded-lg border border-gray-200 bg-gray-50/60 p-3 dark:bg-gray-900/30">
            <div>
              <span className={captionClass}>{t.departmentsCaption}</span>
              {form.departmentIds.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {form.departmentIds.map((id) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 rounded-full bg-white py-0.5 pl-2 pr-1 text-xs text-gray-800 ring-1 ring-gray-200"
                    >
                      <Building2 className="h-3 w-3 text-gray-500" aria-hidden="true" />
                      {pathOf.get(id)?.split(" › ").pop() ?? t.deletedDepartment}
                      <button
                        type="button"
                        onClick={() => toggleDepartment(id)}
                        aria-label={t.removeDepartment}
                        className="rounded-full p-0.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <input
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder={t.findDepartment}
                aria-label={t.findDepartment}
                className={inputClass}
              />
              <div className="mt-1 max-h-44 overflow-y-auto rounded-md border border-gray-200 bg-white">
                {listed.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-gray-500">{t.nothingFound}</p>
                ) : (
                  listed.map((department) => (
                    <label
                      key={department.id}
                      className="flex cursor-pointer items-start gap-2 px-3 py-1.5 text-sm hover:bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={form.departmentIds.includes(department.id)}
                        onChange={() => toggleDepartment(department.id)}
                      />
                      <span className="min-w-0 text-gray-800">{department.path}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
            <div>
              <span className={captionClass}>{t.employees}</span>
              <UserPicker value={form.users} onChange={(users) => setForm({ ...form, users })} />
            </div>
          </div>
        )}

        {error && <p className={errorClass}>{error}</p>}

        <div className="flex items-center justify-between gap-3">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? t.saving : isNew ? t.addSection : t.save}
          </button>
          {!isNew && (
            <button type="button" onClick={remove} disabled={busy} className={dangerButton}>
              {t.deleteSection}
            </button>
          )}
        </div>
      </form>
    </KbDialog>
  );
}
