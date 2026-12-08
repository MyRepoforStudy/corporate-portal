"use client";

import { useState, type FormEvent } from "react";
import type { Appointment } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { fill, formatDateShort } from "@/lib/i18n/format";
import {
  CONTENT_LOCALES,
  langValue,
  readTranslations,
  withTranslation,
  type EditLang,
  type Translations,
} from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";
import { DepartmentHeadPicker, type EmployeeOption } from "@/components/admin/department-head-picker";
import { APPOINTMENT_DAYS_VISIBLE, calendarDay, getAppointmentWindow } from "@/lib/appointments";

type Row = Appointment & {
  employee: {
    id: string;
    fullName: string;
    photoUrl: string | null;
    position: { title: string };
    department: { name: string };
  };
};

/**
 * The employee search returns whole employees: the position and the department (with their translations) fill in
 * the form.
 */
type PickedEmployee = EmployeeOption & {
  position: { title: string; translations?: unknown };
  department?: { name: string; translations?: unknown } | null;
};

const FIELDS = ["positionTitle", "departmentName", "note"] as const;

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";

const todayInput = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/** Stored as 00:00 UTC of its day: "2026-11-25T00:00:00.000Z" -> "2026-11-25". */
const dayInput = (value: Date | string) => new Date(value).toISOString().slice(0, 10);

const emptyForm = () => ({
  employee: null as PickedEmployee | null,
  positionTitle: "",
  departmentName: "",
  appointedAt: todayInput(),
  note: "",
});
type Form = ReturnType<typeof emptyForm>;

function StatusBadge({ appointedAt }: { appointedAt: Date | string }) {
  const { t } = useAdminI18n();
  const { from, to } = getAppointmentWindow();
  const time = new Date(appointedAt).getTime();
  if (time >= to.getTime()) {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
        {t.appointments.statusFuture}
      </span>
    );
  }
  if (time >= from.getTime()) {
    return (
      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800 dark:bg-green-900/50 dark:text-green-200">
        {t.appointments.statusShown}
      </span>
    );
  }
  return <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">{t.appointments.statusPast}</span>;
}

/** Admin -> Кадровые назначения: who was appointed to what - the section of the same name on the home page. */
export function AppointmentsAdmin() {
  const { t, locale } = useAdminI18n();
  const { items, isLoading, create, update, remove } = useCrudList<Row>("/api/admin/appointments");
  const [form, setForm] = useState<Form>(emptyForm);
  const [translations, setTranslations] = useState<Translations>({});
  const [lang, setLang] = useState<EditLang>("ru");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pickEmployee(picked: EmployeeOption | null) {
    const employee = picked as PickedEmployee | null;
    // The new position and department come from the employee's card, in all three languages; HR corrects them if
    // the card is not updated yet.
    setForm((current) => ({
      ...current,
      employee,
      positionTitle: employee ? employee.position.title : current.positionTitle,
      departmentName: employee?.department?.name ?? (employee ? "" : current.departmentName),
    }));
    if (!employee) return;
    const position = readTranslations(employee.position.translations);
    const department = readTranslations(employee.department?.translations);
    setTranslations((current) => {
      let next = current;
      for (const code of CONTENT_LOCALES) {
        next = withTranslation(next, code, "positionTitle", position[code]?.title ?? "");
        next = withTranslation(next, code, "departmentName", department[code]?.name ?? "");
      }
      return next;
    });
  }

  function setText(field: (typeof FIELDS)[number], text: string) {
    if (lang === "ru") setForm({ ...form, [field]: text });
    else setTranslations(withTranslation(translations, lang, field, text));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.employee) {
      setError(t.appointments.chooseEmployee);
      return;
    }
    if (form.positionTitle.trim().length < 2) {
      setLang("ru");
      return;
    }
    setIsSaving(true);
    const payload = {
      employeeId: form.employee.id,
      positionTitle: form.positionTitle,
      departmentName: form.departmentName || null,
      appointedAt: form.appointedAt,
      note: form.note || null,
      translations,
    };
    const result = editingId ? await update(editingId, payload) : await create(payload);
    setIsSaving(false);
    if (result) {
      setError(result);
      return;
    }
    cancelEdit();
  }

  function startEdit(row: Row) {
    setEditingId(row.id);
    setError(null);
    setForm({
      employee: { id: row.employee.id, fullName: row.employee.fullName, position: row.employee.position },
      positionTitle: row.positionTitle,
      departmentName: row.departmentName ?? "",
      appointedAt: dayInput(row.appointedAt),
      note: row.note ?? "",
    });
    setTranslations(readTranslations(row.translations));
    setLang("ru");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
    setTranslations({});
    setLang("ru");
    setError(null);
  }

  async function handleDelete(row: Row) {
    if (!confirm(fill(t.appointments.confirmDelete, { name: row.employee.fullName, position: row.positionTitle }))) return;
    const result = await remove(row.id);
    if (result) setError(result);
    if (editingId === row.id) cancelEdit();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{t.appointments.title}</h1>
        <p className="text-sm text-gray-500">{fill(t.appointments.subtitle, { days: APPOINTMENT_DAYS_VISIBLE })}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-gray-900">
          {editingId ? t.appointments.editTitle : t.appointments.newTitle}
        </h2>
        <div>
          <span className="mb-1 block text-xs text-gray-500">{t.appointments.employee}</span>
          <DepartmentHeadPicker value={form.employee} onChange={pickEmployee} placeholder={t.appointments.typeName} />
        </div>
        <LangTabs value={lang} onChange={setLang} translations={translations} fields={FIELDS} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs text-gray-500">{t.appointments.position}</span>
            <input
              value={langValue(translations, lang, "positionTitle", form.positionTitle)}
              onChange={(e) => setText("positionTitle", e.target.value)}
              placeholder={lang === "ru" ? undefined : form.positionTitle}
              maxLength={150}
              className={inputClass}
              required={lang === "ru"}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-gray-500">{t.appointments.department}</span>
            <input
              value={langValue(translations, lang, "departmentName", form.departmentName)}
              onChange={(e) => setText("departmentName", e.target.value)}
              placeholder={lang === "ru" ? undefined : form.departmentName}
              maxLength={150}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-gray-500">{t.appointments.date}</span>
            <input
              type="date"
              value={form.appointedAt}
              onChange={(e) => setForm({ ...form, appointedAt: e.target.value })}
              className={inputClass}
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-gray-500">{t.appointments.note}</span>
            <input
              value={langValue(translations, lang, "note", form.note)}
              onChange={(e) => setText("note", e.target.value)}
              maxLength={300}
              placeholder={lang === "ru" ? t.appointments.notePlaceholder : form.note || t.appointments.notePlaceholder}
              className={inputClass}
            />
          </label>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isSaving ? t.common.saving : editingId ? t.common.save : t.appointments.add}
          </button>
          {editingId && (
            <button type="button" onClick={cancelEdit} className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">
              {t.common.cancel}
            </button>
          )}
        </div>
      </form>

      {isLoading ? (
        <p className="text-sm text-gray-500">{t.common.loading}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-gray-500">{t.appointments.empty}</p>
      ) : (
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {items.map((row) => (
            <div key={row.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {row.employee.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={row.employee.photoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full border border-gray-200 object-cover" />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-medium text-gray-500">
                    {row.employee.fullName.charAt(0)}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-900">
                    {row.employee.fullName}
                    <StatusBadge appointedAt={row.appointedAt} />
                  </p>
                  <p className="text-xs text-gray-500">
                    {[
                      row.positionTitle,
                      row.departmentName,
                      fill(t.appointments.since, { date: formatDateShort(calendarDay(row.appointedAt), locale) }),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {row.note && <p className="text-xs italic text-gray-500">{row.note}</p>}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <button onClick={() => startEdit(row)} className="text-sm text-brand-700 hover:underline dark:text-brand-300">
                  {t.common.edit}
                </button>
                <button onClick={() => handleDelete(row)} className="text-sm text-red-600 hover:underline dark:text-red-400">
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
