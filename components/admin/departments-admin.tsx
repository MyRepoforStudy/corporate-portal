"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { Department } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { DepartmentHeadPicker, type EmployeeOption } from "@/components/admin/department-head-picker";
import { DepartmentCurators } from "@/components/admin/department-curators";
import { DepartmentIcon } from "@/components/org-structure/department-icon";
import { DEPARTMENT_ICONS, autoDepartmentIconKey, departmentIconOption } from "@/lib/department-icons";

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

// icon "" = picked from the name (see lib/department-icons.ts)
const emptyForm = { name: "", parentId: "", order: "0", isPublished: true, icon: "" };

export function DepartmentsAdmin() {
  const { items, isLoading, reload, create, update, remove } =
    useCrudList<DepartmentWithCount>("/api/departments");
  const [form, setForm] = useState(emptyForm);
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const payload = {
      name: form.name,
      parentId: form.parentId || null,
      headEmployeeId: headEmployee?.id ?? null,
      order: Number(form.order),
      isPublished: form.isPublished,
      icon: form.icon || null,
    };
    const result = editingId ? await update(editingId, payload) : await create(payload);
    if (result) {
      setError(result);
      return;
    }
    setForm(emptyForm);
    setHeadEmployee(null);
    setEditingId(null);
  }

  function startEdit(dept: DepartmentWithCount) {
    setEditingId(dept.id);
    setForm({
      name: dept.name,
      parentId: dept.parentId ?? "",
      order: String(dept.order),
      isPublished: dept.isPublished,
      icon: dept.icon ?? "",
    });
    setHeadEmployee(dept.headEmployee);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setHeadEmployee(null);
  }

  async function handleDelete(id: string) {
    if (!confirm("Удалить отдел? Возможно только если в нём нет сотрудников и подотделов.")) return;
    const result = await remove(id);
    if (result) setError(result);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Отделы</h1>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-white p-4">
        <div>
          <label className="mb-1 block text-sm text-gray-700">Название</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">Родительский отдел</label>
          <select
            value={form.parentId}
            onChange={(e) => setForm({ ...form, parentId: e.target.value })}
            className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          >
            <option value="">— нет (верхний уровень) —</option>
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
            Руководитель <span className="font-normal text-gray-500">(необязательно)</span>
          </label>
          <DepartmentHeadPicker value={headEmployee} onChange={setHeadEmployee} />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">Иконка на оргструктуре</label>
          <div className="flex items-center gap-2">
            <DepartmentIcon department={{ name: form.name, icon: form.icon || null }} size={38} />
            <select
              value={form.icon}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
              className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
            >
              <option value="">
                Авто по названию — {departmentIconOption(autoDepartmentIconKey(form.name))?.label ?? "здание"}
              </option>
              {DEPARTMENT_ICONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">Порядок</label>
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
          Опубликован
        </label>
        <button
          type="submit"
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          {editingId ? "Сохранить" : "Добавить"}
        </button>
        {editingId && (
          <button
            type="button"
            onClick={cancelEdit}
            className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
          >
            Отмена
          </button>
        )}
      </form>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {blocks.length > 0 && <DepartmentCurators blocks={blocks} onSaved={reload} />}

      {isLoading ? (
        <p className="text-sm text-gray-500">Загрузка...</p>
      ) : (
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {sorted.map((dept) => (
            <div key={dept.id} className="flex items-center justify-between px-4 py-2.5">
              <div className="flex items-center gap-2">
                <DepartmentIcon department={dept} size={26} />
                <span className="text-sm text-gray-800">{labels.get(dept.id)}</span>
                {!dept.isPublished && (
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                    скрыт
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500">{dept.headEmployee?.fullName ?? "— по рангу —"}</span>
                <span className="text-xs text-gray-500">{dept._count.employees} сотр.</span>
                <button onClick={() => startEdit(dept)} className="text-sm text-brand-700 hover:underline dark:text-brand-300">
                  Изменить
                </button>
                <button onClick={() => handleDelete(dept.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
                  Удалить
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
