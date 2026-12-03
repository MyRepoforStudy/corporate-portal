"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { DepartmentHeadPicker, type EmployeeOption } from "@/components/admin/department-head-picker";
import { DepartmentIcon } from "@/components/org-structure/department-icon";

export interface CuratorBlock {
  id: string;
  name: string;
  icon: string | null;
  isPublished: boolean;
  curatorEmployee: EmployeeOption | null;
}

/**
 * Admin -> Отделы: who oversees each block right under the top department. The first screen of the org chart is
 * the chairman with the leaders below; a click on a leader opens the blocks they oversee (lib/org-explorer.ts). A
 * block without a curator is the chairman's. Every choice is saved at once.
 */
export function DepartmentCurators({
  blocks,
  onSaved,
}: {
  blocks: CuratorBlock[];
  onSaved: () => Promise<void>;
}) {
  // The choice shows at once, before the list is reloaded from the server.
  const [pending, setPending] = useState<Record<string, EmployeeOption | null>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const curatorOf = (block: CuratorBlock) => (block.id in pending ? pending[block.id] : block.curatorEmployee);
  const assigned = blocks.filter((block) => curatorOf(block)).length;

  function forget(blockId: string) {
    setPending((current) => {
      const next = { ...current };
      delete next[blockId];
      return next;
    });
  }

  async function save(block: CuratorBlock, curator: EmployeeOption | null) {
    setError(null);
    setSavedId(null);
    setSavingId(block.id);
    setPending((current) => ({ ...current, [block.id]: curator }));
    try {
      const res = await fetch(`/api/departments/${block.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ curatorEmployeeId: curator?.id ?? null }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const fieldError = Object.values(body?.details?.fieldErrors ?? {}).flat()[0];
        setError(`«${block.name}»: ${fieldError ?? body?.error ?? "не удалось сохранить"}`);
        forget(block.id);
        return;
      }
      await onSaved();
      forget(block.id);
      setSavedId(block.id);
    } catch {
      setError("Нет связи с сервером — проверьте сеть и попробуйте ещё раз");
      forget(block.id);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-medium text-gray-900">Первый экран «Оргструктуры»: кто курирует блоки</h2>
          <p className="mt-1 max-w-3xl text-xs text-gray-500">
            На первом экране — председатель и под ним руководители, за которыми закреплены блоки; нажатие на
            руководителя открывает его блоки. Блок без куратора — у председателя. Пока ни один блок не закреплён, под
            председателем сразу идут все блоки. Порядок — по полю «Порядок» блоков; сохраняется сразу.
          </p>
        </div>
        <a href="/org-structure" className="shrink-0 text-sm text-brand-700 hover:underline dark:text-brand-300">
          Как видят сотрудники →
        </a>
      </div>

      <div className="grid gap-x-8 gap-y-2 xl:grid-cols-2">
        {blocks.map((block) => (
          <div key={block.id} className="flex items-center gap-3">
            <DepartmentIcon department={block} size={28} />
            <span className="min-w-0 flex-1 text-sm text-gray-800">
              {block.name}
              {!block.isPublished && (
                <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">скрыт</span>
              )}
            </span>
            <div className="w-72 shrink-0">
              <DepartmentHeadPicker
                value={curatorOf(block)}
                onChange={(curator) => save(block, curator)}
                placeholder="Председатель (по умолчанию)"
              />
            </div>
            <span className="w-5 shrink-0" aria-live="polite">
              {savingId === block.id ? (
                <span className="block h-3.5 w-3.5 animate-spin rounded-full border-2 border-gray-300 border-t-brand-600" />
              ) : savedId === block.id ? (
                <>
                  <Check className="h-4 w-4 text-green-600 dark:text-green-400" aria-hidden="true" />
                  <span className="sr-only">Сохранено</span>
                </>
              ) : null}
            </span>
          </div>
        ))}
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <p className="text-xs text-gray-500">
        Закреплено блоков: {assigned} из {blocks.length}
      </p>
    </section>
  );
}
