"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { UserCog } from "lucide-react";
import { fill, formatCount } from "@/lib/i18n/format";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { EditorsDialog } from "@/components/kb/kb-space-tools";
import {
  captionClass,
  dangerButton,
  errorClass,
  inputClass,
  linkButton,
  primaryButton,
  useKbApi,
} from "@/components/kb/kb-client";

interface SpaceRow {
  id: string;
  departmentId: string;
  /** Department names in the admin's language, from the top down. */
  path: string[];
  description: string | null;
  managers: string[];
  editors: { userId: string; name: string }[];
  sections: number;
  pages: number;
}

interface DepartmentRow {
  id: string;
  path: string[];
  hasSpace: boolean;
}

/** Admin -> База знаний: create and remove the departments' spaces, name their editors. The contents stay theirs. */
export function KbAdmin() {
  const { t: admin, locale } = useAdminI18n();
  const t = admin.kb;
  const { send, errorText } = useKbApi();
  const [spaces, setSpaces] = useState<SpaceRow[]>([]);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<SpaceRow | null>(null);

  // errorText changes identity with every render: the first load must not wait for it.
  const load = useCallback(async () => {
    const res = await fetch("/api/admin/kb/spaces").catch(() => null);
    if (res?.ok) {
      const body = (await res.json()) as { spaces: SpaceRow[]; departments: DepartmentRow[] };
      setSpaces(body.spaces);
      setDepartments(body.departments);
      setLoadError(null);
    } else {
      setLoadError(await errorText(res));
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const free = useMemo(() => departments.filter((department) => !department.hasSpace), [departments]);

  async function create(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!departmentId) {
      setFormError(t.chooseDepartment);
      return;
    }
    setBusy(true);
    const result = await send("POST", "/api/admin/kb/spaces", { departmentId, description: description.trim() || null });
    setBusy(false);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    setDepartmentId("");
    setDescription("");
    await load();
  }

  async function remove(space: SpaceRow) {
    setListError(null);
    const name = space.path[space.path.length - 1];
    if (space.sections > 0) {
      setListError(fill(t.hasSections, { name, n: space.sections }));
      return;
    }
    if (!confirm(fill(t.confirmDelete, { name }))) return;
    const result = await send("DELETE", `/api/admin/kb/spaces/${space.id}`);
    if (result.error) setListError(result.error);
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold text-gray-900">{t.title}</h1>
          <p className="text-sm text-gray-500">{t.subtitle}</p>
        </div>
        <Link href="/kb" className="shrink-0 text-sm text-brand-700 hover:underline dark:text-brand-300">
          {t.openKb}
        </Link>
      </div>

      {loadError && <p className={errorClass}>{loadError}</p>}

      <form onSubmit={create} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-gray-900">{t.newSpace}</h2>
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-end">
          <label className="block">
            <span className={captionClass}>{t.department}</span>
            <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className={inputClass}>
              <option value="">{t.choose}</option>
              {free.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.path.join(" › ")}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={captionClass}>{t.descriptionOptional}</span>
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={500}
              className={inputClass}
            />
          </label>
          <button type="submit" disabled={busy} className={`${primaryButton} whitespace-nowrap`}>
            {busy ? admin.common.creating : admin.common.create}
          </button>
        </div>
        <p className="text-xs text-gray-500">{t.managersHint}</p>
        {formError && <p className={errorClass}>{formError}</p>}
      </form>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-gray-900">{fill(t.spacesCount, { n: spaces.length })}</h2>
        {listError && <p className={errorClass}>{listError}</p>}
        {loading ? (
          <p className="text-sm text-gray-500">{admin.common.loading}</p>
        ) : spaces.length === 0 ? (
          <p className="text-sm text-gray-500">{t.noSpaces}</p>
        ) : (
          <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
            {spaces.map((space) => (
              <div key={space.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3" data-space-row>
                <div className="min-w-0 flex-1">
                  {space.path.length > 1 && (
                    <p className="truncate text-xs text-gray-400">{space.path.slice(0, -1).join(" › ")}</p>
                  )}
                  <p className="text-sm font-medium text-gray-900">{space.path[space.path.length - 1]}</p>
                  <p className="text-xs text-gray-500">
                    {fill(t.sectionsCount, { n: space.sections })} · {formatCount(space.pages, t.pagesForms, locale)}
                  </p>
                  <p className="mt-1 text-xs text-gray-600">
                    {fill(t.managers, {
                      names: space.managers.length > 0 ? space.managers.join(", ") : t.managersNotSet,
                    })}
                  </p>
                  <p className="text-xs text-gray-600">
                    {fill(t.editors, {
                      names:
                        space.editors.length > 0 ? space.editors.map((editor) => editor.name).join(", ") : t.editorsNone,
                    })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <Link href={`/kb/${space.id}`} className={linkButton}>
                    {admin.common.open}
                  </Link>
                  <button type="button" onClick={() => setEditing(space)} className={`${linkButton} inline-flex items-center gap-1`}>
                    <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.editorsButton}
                  </button>
                  <button type="button" onClick={() => remove(space)} className={dangerButton}>
                    {admin.common.delete}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <EditorsDialog
          spaceId={editing.id}
          spaceName={editing.path[editing.path.length - 1]}
          initial={editing.editors.map((editor) => ({ id: editor.userId, name: editor.name }))}
          onClose={() => setEditing(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
