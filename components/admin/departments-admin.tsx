"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { Department } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { DepartmentHeadPicker, type EmployeeOption } from "@/components/admin/department-head-picker";
import { DepartmentCurators } from "@/components/admin/department-curators";
import { DepartmentIcon } from "@/components/org-structure/department-icon";
import { DEPARTMENT_ICONS, autoDepartmentIconKey, departmentIconOption } from "@/lib/department-icons";
import { DEPARTMENT_DIRECTIONS_MAX } from "@/lib/validations/org";
import { fill } from "@/lib/i18n/format";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";

type DepartmentWithCount = Department & {
  _count: { employees: number };
  headEmployee: EmployeeOption | null;
  curatorEmployee: EmployeeOption | null;
};

function buildLabels(departments: DepartmentWithCount[]): Map<string, string> {
  const byId = new Map(departments.map((d) => [d.id, d]));
  const labels = new Map<string, string>();

  function depth(dept: DepartmentWithCount): number {
    let d = 0;
    let current = dept;
    while (current.parentId && byId.has(current.parentId)) {
      d += 1;
      current = byId.get(current.parentId)!;
    }
    return d;
  }

  for (const dept of departments) {
    labels.set(dept.id, `${"— ".repeat(depth(dept))}${dept.name}`);
  }
  return labels;
}

// icon "" = picked from the name (see lib/department-icons.ts); directions = one per line
const emptyForm = {
  name: "",
  parentId: "",
  order: "0",
  isPublished: true,
  icon: "",
  description: "",
  phone: "",
  email: "",
  location: "",
  directions: "",
};
const DESCRIPTION_MAX = 1000;
// The texts with a Kazakh and a Korean version; the directions translation is kept one per line, as typed.
const FIELDS = ["name", "description", "location", "directions"] as const;

const directionLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

export function DepartmentsAdmin() {
  const { t } = useAdminI18n();
  const { items, isLoading, reload, create, update, remove } =
    useCrudList<DepartmentWithCount>("/api/departments");
  const [form, setForm] = useState(emptyForm);
  const [translations, setTranslations] = useState<Translations>({});
  const [lang, setLang] = useState<EditLang>("ru");
  const [headEmployee, setHeadEmployee] = useState<EmployeeOption | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const labels = useMemo(() => buildLabels(items), [items]);
  const sorted = useMemo(
    () => [...items].sort((a, b) => (labels.get(a.id) ?? "").localeCompare(labels.get(b.id) ?? "")),
    [items, labels]
  );

  // The blocks right under the single top department («Правление»): their curators make the rows of the first
  // page of the org chart. With several top-level departments that page has no rows, so there is nothing to set.
  const blocks = useMemo(() => {
    const ids = new Set(items.map((d) => d.id));
    const roots = items.filter((d) => !d.parentId || !ids.has(d.parentId));
    if (roots.length !== 1) return [];
    return items
      .filter((d) => d.parentId === roots[0].id)
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }, [items]);

  function reset() {
    setEditingId(null);
    setForm(emptyForm);
    setTranslations({});
    setLang("ru");
    setHeadEmployee(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.name.trim()) {
      setLang("ru");
      return;
    }
    const payload = {
      name: form.name,
      parentId: form.parentId || null,
      headEmployeeId: headEmployee?.id ?? null,
      order: Number(form.order),
      isPublished: form.isPublished,
      icon: form.icon || null,
      description: form.description.trim() || null,
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      location: form.location.trim() || null,
      directions: directionLines(form.directions),
      translations,
    };
    const result = editingId ? await update(editingId, payload) : await create(payload);
    if (result) {
      setError(result);
      return;
    }
    reset();
  }

  function startEdit(dept: DepartmentWithCount) {
    setEditingId(dept.id);
    setForm({
      name: dept.name,
      parentId: dept.parentId ?? "",
      order: String(dept.order),
      isPublished: dept.isPublished,
      icon: dept.icon ?? "",
      description: dept.description ?? "",
      phone: dept.phone ?? "",
      email: dept.email ?? "",
      location: dept.location ?? "",
      directions: dept.directions.join("\n"),
    });
    setTranslations(readTranslations(dept.translations));
    setLang("ru");
    setHeadEmployee(dept.headEmployee);
  }

  async function handleDelete(id: string) {
    if (!confirm(t.departments.confirmDelete)) return;
    const result = await remove(id);
    if (result) setError(result);
  }

  function setText(field: (typeof FIELDS)[number], text: string) {
    if (lang === "ru") setForm({ ...form, [field]: text });
    else setTranslations(withTranslation(translations, lang, field, text));
  }

  const iconLabel = (key: string, fallback: string) => t.departmentIcons[key] ?? fallback;
  const autoIcon = departmentIconOption(autoDepartmentIconKey(form.name));
  const description = langValue(translations, lang, "description", form.description);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">{t.departments.title}</h1>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-white p-4">
        <LangTabs value={lang} onChange={setLang} translations={translations} fields={FIELDS} className="w-full" />
        <div>
          <label className="mb-1 block text-sm text-gray-700">{t.departments.name}</label>
          <input
            type="text"
            value={langValue(translations, lang, "name", form.name)}
            onChange={(e) => setText("name", e.target.value)}
            placeholder={lang === "ru" ? undefined : form.name}
            maxLength={200}
            className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
            required={lang === "ru"}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">{t.departments.parent}</label>
          <select
            value={form.parentId}
            onChange={(e) => setForm({ ...form, parentId: e.target.value })}
            className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          >
            <option value="">{t.departments.noParent}</option>
            {sorted
              .filter((d) => d.id !== editingId)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {labels.get(d.id)}
                </option>
              ))}
          </select>
        </div>
        <div className="w-64">
          <label className="mb-1 block text-sm text-gray-700">
            {t.departments.head} <span className="font-normal text-gray-500">({t.common.optional})</span>
          </label>
          <DepartmentHeadPicker value={headEmployee} onChange={setHeadEmployee} />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">{t.departments.icon}</label>
          <div className="flex items-center gap-2">
            <DepartmentIcon department={{ name: form.name, icon: form.icon || null }} size={38} />
            <select
              value={form.icon}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
              className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
            >
              <option value="">
                {fill(t.departments.iconAuto, {
                  icon: autoIcon ? iconLabel(autoIcon.key, autoIcon.label) : t.departments.iconDefault,
                })}
              </option>
              {DEPARTMENT_ICONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {iconLabel(option.key, option.label)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">{t.common.order}</label>
          <input
            type="number"
            min={0}
            value={form.order}
            onChange={(e) => setForm({ ...form, order: e.target.value })}
            className="w-20 rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          />
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.isPublished}
            onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
            className="h-4 w-4 rounded border-gray-300"
          />
          {t.departments.published}
        </label>
        <fieldset className="w-full space-y-3 border-t border-gray-100 pt-3">
          <legend className="text-sm text-gray-500">{t.departments.panelLegend}</legend>
          <div>
            <label htmlFor="department-description" className="mb-1 block text-sm text-gray-700">
              {t.departments.description}
            </label>
            <textarea
              id="department-description"
              value={description}
              onChange={(e) => setText("description", e.target.value)}
              rows={3}
              maxLength={DESCRIPTION_MAX}
              placeholder={lang === "ru" || !form.description ? t.departments.descriptionPlaceholder : form.description}
              className="w-full max-w-3xl rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            />
            {description.length > DESCRIPTION_MAX - 100 && (
              <p className="mt-0.5 text-xs text-gray-500">
                {description.length} / {DESCRIPTION_MAX}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="department-directions" className="mb-1 block text-sm text-gray-700">
              {t.departments.directions}{" "}
              <span className="font-normal text-gray-500">
                {fill(t.departments.directionsHint, { max: DEPARTMENT_DIRECTIONS_MAX })}
              </span>
            </label>
            <textarea
              id="department-directions"
              value={langValue(translations, lang, "directions", form.directions)}
              onChange={(e) => setText("directions", e.target.value)}
              rows={4}
              placeholder={lang === "ru" || !form.directions ? t.departments.directionsPlaceholder : form.directions}
              className="w-full max-w-3xl rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <div>
              <label htmlFor="department-phone" className="mb-1 block text-sm text-gray-700">
                {t.departments.phone}
              </label>
              <input
                id="department-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                maxLength={40}
                className="w-52 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              />
            </div>
            <div>
              <label htmlFor="department-email" className="mb-1 block text-sm text-gray-700">
                {t.departments.email}
              </label>
              <input
                id="department-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                maxLength={120}
                className="w-64 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              />
            </div>
            <div className="min-w-[16rem] flex-1">
              <label htmlFor="department-location" className="mb-1 block text-sm text-gray-700">
                {t.departments.location}
              </label>
              <input
                id="department-location"
                type="text"
                value={langValue(translations, lang, "location", form.location)}
                onChange={(e) => setText("location", e.target.value)}
                maxLength={200}
                placeholder={lang === "ru" || !form.location ? t.departments.locationPlaceholder : form.location}
                className="w-full max-w-md rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              />
            </div>
          </div>
        </fieldset>
        <button
          type="submit"
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          {editingId ? t.common.save : t.common.add}
        </button>
        {editingId && (
          <button type="button" onClick={reset} className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">
            {t.common.cancel}
          </button>
        )}
      </form>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {blocks.length > 0 && <DepartmentCurators blocks={blocks} onSaved={reload} />}

      {isLoading ? (
        <p className="text-sm text-gray-500">{t.common.loading}</p>
      ) : (
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {sorted.map((dept) => (
            <div key={dept.id} className="flex items-center justify-between px-4 py-2.5">
              <div className="flex items-center gap-2">
                <DepartmentIcon department={dept} size={26} />
                <span className="text-sm text-gray-800">{labels.get(dept.id)}</span>
                {!dept.isPublished && (
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">{t.departments.hidden}</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500">{dept.headEmployee?.fullName ?? t.departments.byRank}</span>
                <span className="text-xs text-gray-500">{fill(t.departments.employeesCount, { n: dept._count.employees })}</span>
                <button onClick={() => startEdit(dept)} className="text-sm text-brand-700 hover:underline dark:text-brand-300">
                  {t.common.edit}
                </button>
                <button onClick={() => handleDelete(dept.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
                  {t.common.delete}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
