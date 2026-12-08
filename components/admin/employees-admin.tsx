"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Download, FileSpreadsheet, Search, SearchX, Users } from "lucide-react";
import type { AbsenceType, Department, Employee, Position } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { toDateInputValue } from "@/lib/booking-time";
import { UNKNOWN_BIRTH_YEAR } from "@/lib/birthdays";
import { EmptyState } from "@/components/ui/empty-state";
import { fill } from "@/lib/i18n/format";
import { useAdminI18n } from "@/components/admin/admin-i18n";

type EmployeeWithRelations = Employee & { department: Department; position: Position };

const emptyForm = {
  fullName: "",
  email: "",
  phone: "",
  photoUrl: "",
  birthDate: "",
  hireDate: "",
  departmentId: "",
  positionId: "",
  activityArea: "",
  location: "",
};

/** When and why the employee is away (vacation, sick leave, maternity leave): how the org chart marks them. */
function AbsenceEditor({ employee, onSaved }: { employee: EmployeeWithRelations; onSaved: () => void }) {
  const { t } = useAdminI18n();
  const initialStart = employee.vacationStart ? toDateInputValue(new Date(employee.vacationStart)) : "";
  const initialEnd = employee.vacationEnd ? toDateInputValue(new Date(employee.vacationEnd)) : "";

  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [type, setType] = useState<AbsenceType>(employee.absenceType);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isDirty =
    start !== initialStart ||
    end !== initialEnd ||
    type !== employee.absenceType;

  async function handleSave() {
    setIsSaving(true);
    setError(null);
    const res = await fetch(`/api/employees/${employee.id}/vacation`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vacationStart: start || null,
        vacationEnd: end || null,
        absenceType: type,
      }),
    });
    setIsSaving(false);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error ?? t.employees.absenceSaveFailed);
      return;
    }
    onSaved();
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-gray-600">
      <div className="flex items-center gap-1.5">
        <span>{t.employees.absence}</span>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as AbsenceType)}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-1.5 py-1"
          title={t.employees.absenceTypeHint}
        >
          <option value="VACATION">{t.employees.absenceTypes.VACATION}</option>
          <option value="SICK_LEAVE">{t.employees.absenceTypes.SICK_LEAVE}</option>
          <option value="MATERNITY">{t.employees.absenceTypes.MATERNITY}</option>
        </select>
        <input
          type="date"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className="w-[124px] rounded-md border border-gray-300 bg-white text-gray-900 px-1.5 py-1"
          title={t.employees.absenceFrom}
        />
        <span>–</span>
        <input
          type="date"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          className="w-[124px] rounded-md border border-gray-300 bg-white text-gray-900 px-1.5 py-1"
          title={t.employees.absenceTo}
        />
      </div>
      {isDirty && (
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300"
        >
          {t.common.save}
        </button>
      )}
      {error && <span className="text-red-600 dark:text-red-400">{error}</span>}
    </div>
  );
}

export function EmployeesAdmin() {
  const { t } = useAdminI18n();
  const { items, isLoading, create, update, remove, reload } =
    useCrudList<EmployeeWithRelations>("/api/employees");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [query, setQuery] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDepartmentId, setBulkDepartmentId] = useState("");
  const [bulkPositionId, setBulkPositionId] = useState("");
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (employee) =>
        employee.fullName.toLowerCase().includes(q) ||
        employee.email.toLowerCase().includes(q) ||
        employee.department.name.toLowerCase().includes(q) ||
        employee.position.title.toLowerCase().includes(q)
    );
  }, [items, query]);

  const allFilteredSelected = filtered.length > 0 && filtered.every((e) => selectedIds.has(e.id));

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelectedIds((prev) => {
      if (allFilteredSelected) {
        const next = new Set(prev);
        for (const e of filtered) next.delete(e.id);
        return next;
      }
      const next = new Set(prev);
      for (const e of filtered) next.add(e.id);
      return next;
    });
  }

  function clearSelection() {
    setSelectedIds(new Set());
    setBulkDepartmentId("");
    setBulkPositionId("");
    setBulkError(null);
  }

  async function handleBulkApply() {
    if (!bulkDepartmentId && !bulkPositionId) return;
    setBulkError(null);
    const targets = items.filter((e) => selectedIds.has(e.id));
    setBulkProgress({ done: 0, total: targets.length });

    let failed = 0;
    for (const employee of targets) {
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: employee.fullName,
          email: employee.email,
          phone: employee.phone ?? "",
          photoUrl: employee.photoUrl ?? "",
          birthDate: employee.birthDate ? toDateInputValue(new Date(employee.birthDate)) : "",
          hireDate: employee.hireDate ? toDateInputValue(new Date(employee.hireDate)) : "",
          departmentId: bulkDepartmentId || employee.departmentId,
          positionId: bulkPositionId || employee.positionId,
        }),
      });
      if (!res.ok) failed += 1;
      setBulkProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }

    setBulkProgress(null);
    if (failed > 0) {
      setBulkError(fill(t.employees.updateFailed, { failed, total: targets.length }));
    } else {
      clearSelection();
    }
    await reload();
  }

  async function handleBulkDelete() {
    if (!confirm(fill(t.employees.confirmDeleteSelected, { n: selectedIds.size }))) return;
    setBulkError(null);
    const ids = [...selectedIds];
    setBulkProgress({ done: 0, total: ids.length });

    let failed = 0;
    for (const id of ids) {
      const res = await fetch(`/api/employees/${id}`, { method: "DELETE" });
      if (!res.ok) failed += 1;
      setBulkProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }

    setBulkProgress(null);
    if (failed > 0) {
      setBulkError(fill(t.employees.deleteFailed, { failed, total: ids.length }));
    } else {
      clearSelection();
    }
    await reload();
  }

  useEffect(() => {
    fetch("/api/departments")
      .then((r) => r.json())
      .then(setDepartments);
    fetch("/api/positions")
      .then((r) => r.json())
      .then(setPositions);
  }, []);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setIsUploading(true);

    const body = new FormData();
    body.append("image", file);

    const res = await fetch("/api/employees/upload", { method: "POST", body });
    setIsUploading(false);

    if (!res.ok) {
      const responseBody = await res.json().catch(() => null);
      setError(responseBody?.error ?? t.common.photoUploadFailed);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const { url } = await res.json();
    setForm((f) => ({ ...f, photoUrl: url }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const result = editingId ? await update(editingId, form) : await create(form);
    if (result) {
      setError(result);
      return;
    }
    setForm(emptyForm);
    setEditingId(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function startEdit(employee: EmployeeWithRelations) {
    setEditingId(employee.id);
    setForm({
      fullName: employee.fullName,
      email: employee.email,
      phone: employee.phone ?? "",
      photoUrl: employee.photoUrl ?? "",
      birthDate: employee.birthDate ? toDateInputValue(new Date(employee.birthDate)) : "",
      hireDate: employee.hireDate ? toDateInputValue(new Date(employee.hireDate)) : "",
      departmentId: employee.departmentId,
      positionId: employee.positionId,
      activityArea: employee.activityArea ?? "",
      location: employee.location ?? "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleDelete(id: string) {
    if (!confirm(t.employees.confirmDelete)) return;
    const result = await remove(id);
    if (result) setError(result);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">{t.employees.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/admin/employees/export/excel"
            title={t.employees.exportExcelHint}
            className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-green-700 dark:text-green-400" aria-hidden="true" />
            {t.employees.exportExcel}
          </a>
          <a
            href="/api/admin/employees/export"
            title={t.employees.exportCsvHint}
            className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {t.employees.exportCsv}
          </a>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-2">
        <input
          type="text"
          placeholder={t.employees.fullName}
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required
        />
        <input
          type="email"
          placeholder={t.employees.email}
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required
        />
        <input
          type="text"
          placeholder={t.employees.phone}
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
        />
        <div>
          <label className="mb-1 block text-xs text-gray-500">{t.employees.birthDate}</label>
          <input
            type="date"
            value={form.birthDate}
            onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
            className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          />
          {form.birthDate.startsWith(`${UNKNOWN_BIRTH_YEAR}-`) && (
            <p className="mt-1 text-xs text-gray-500">
              {fill(t.employees.unknownYear, { year: UNKNOWN_BIRTH_YEAR })}
            </p>
          )}
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-500">{t.employees.hireDate}</label>
          <input
            type="date"
            value={form.hireDate}
            onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
            className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs text-gray-500">{t.employees.photo}</label>
          <div className="flex items-center gap-3">
            {form.photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={form.photoUrl}
                alt=""
                className="h-12 w-12 rounded-full border border-gray-200 object-cover"
              />
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              className="text-sm"
            />
            {isUploading && <span className="text-xs text-gray-500">{t.common.loading}</span>}
            {form.photoUrl && !isUploading && (
              <button
                type="button"
                onClick={() => {
                  setForm((f) => ({ ...f, photoUrl: "" }));
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="text-xs text-red-600 dark:text-red-400 hover:underline"
              >
                {t.common.remove}
              </button>
            )}
          </div>
        </div>

        <select
          value={form.departmentId}
          onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required
        >
          <option value="">{t.employees.department}</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={form.positionId}
          onChange={(e) => setForm({ ...form, positionId: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required
        >
          <option value="">{t.employees.position}</option>
          {positions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder={t.employees.activityArea}
          value={form.activityArea}
          onChange={(e) => setForm({ ...form, activityArea: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm sm:col-span-2"
        />
        <input
          type="text"
          placeholder={t.employees.location}
          value={form.location}
          onChange={(e) => setForm({ ...form, location: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm sm:col-span-2"
        />

        {error && <p className="text-sm text-red-600 dark:text-red-400 sm:col-span-2">{error}</p>}

        <div className="flex gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={isUploading}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {editingId ? t.common.save : t.employees.add}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
            >
              {t.common.cancel}
            </button>
          )}
        </div>
      </form>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.employees.search}
          className="w-full rounded-md border border-gray-300 bg-white text-gray-900 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand-200 bg-brand-50 p-3 dark:border-brand-800 dark:bg-brand-900/20">
          <span className="text-sm font-medium text-gray-700">{fill(t.employees.selected, { n: selectedIds.size })}</span>

          <select
            value={bulkDepartmentId}
            onChange={(e) => setBulkDepartmentId(e.target.value)}
            className="rounded-md border border-gray-300 bg-white text-gray-900 px-2.5 py-1.5 text-sm"
          >
            <option value="">{t.employees.keepDepartment}</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={bulkPositionId}
            onChange={(e) => setBulkPositionId(e.target.value)}
            className="rounded-md border border-gray-300 bg-white text-gray-900 px-2.5 py-1.5 text-sm"
          >
            <option value="">{t.employees.keepPosition}</option>
            {positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleBulkApply}
            disabled={(!bulkDepartmentId && !bulkPositionId) || bulkProgress !== null}
            className="rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {t.employees.apply}
          </button>
          <button
            type="button"
            onClick={handleBulkDelete}
            disabled={bulkProgress !== null}
            className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400"
          >
            {t.employees.deleteSelected}
          </button>
          <button
            type="button"
            onClick={clearSelection}
            disabled={bulkProgress !== null}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            {t.employees.clearSelection}
          </button>

          {bulkProgress && (
            <span className="text-xs text-gray-500">
              {fill(t.employees.applying, { done: bulkProgress.done, total: bulkProgress.total })}
            </span>
          )}
          {bulkError && <span className="text-sm text-red-600 dark:text-red-400">{bulkError}</span>}
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-gray-500">{t.common.loading}</p>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={query ? SearchX : Users}
          text={query ? t.employees.notFound : t.employees.none}
        />
      ) : (
        <div className="rounded-lg border border-gray-200 bg-white">
          <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-2">
            <input
              type="checkbox"
              checked={allFilteredSelected}
              onChange={toggleSelectAll}
              aria-label={t.employees.selectAll}
              className="h-4 w-4 rounded border-gray-300"
            />
            <span className="text-xs text-gray-500">{fill(t.employees.selectAllCount, { n: filtered.length })}</span>
          </div>
          <div className="divide-y divide-gray-100">
            {filtered.map((employee) => (
            <div key={employee.id} className="flex items-center justify-between px-4 py-2.5">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.has(employee.id)}
                  onChange={() => toggleSelect(employee.id)}
                  aria-label={fill(t.employees.selectOne, { name: employee.fullName })}
                  className="h-4 w-4 shrink-0 rounded border-gray-300"
                />
                {employee.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={employee.photoUrl}
                    alt=""
                    className="h-9 w-9 shrink-0 rounded-full border border-gray-200 object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-medium text-gray-500">
                    {employee.fullName.charAt(0)}
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium text-gray-900">{employee.fullName}</p>
                  <p className="text-xs text-gray-500">
                    {employee.position.title} · {employee.department.name} · {employee.email}
                    {employee.location ? ` · ${employee.location}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <AbsenceEditor employee={employee} onSaved={reload} />
                <button
                  onClick={() => startEdit(employee)}
                  className="text-sm text-brand-700 hover:underline dark:text-brand-300"
                >
                  {t.common.edit}
                </button>
                <button
                  onClick={() => handleDelete(employee.id)}
                  className="text-sm text-red-600 dark:text-red-400 hover:underline"
                >
                  {t.common.delete}
                </button>
              </div>
            </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
