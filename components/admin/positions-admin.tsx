"use client";

import { useState, type FormEvent } from "react";
import type { Position } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { fill } from "@/lib/i18n/format";
import { CONTENT_LOCALES, hasTranslation, readTranslations, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { TriLangInput } from "@/components/admin/tri-lang-input";

const emptyForm = { title: "", rank: "0" };

export function PositionsAdmin() {
  const { t } = useAdminI18n();
  const { items, isLoading, create, update, remove } = useCrudList<Position>("/api/positions");
  const [form, setForm] = useState(emptyForm);
  const [translations, setTranslations] = useState<Translations>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [onlyUntranslated, setOnlyUntranslated] = useState(false);

  function reset() {
    setEditingId(null);
    setForm(emptyForm);
    setTranslations({});
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const data = { title: form.title, rank: Number(form.rank), translations };
    const result = editingId ? await update(editingId, data) : await create(data);
    if (result) {
      setError(result);
      return;
    }
    reset();
  }

  function startEdit(position: Position) {
    setEditingId(position.id);
    setForm({ title: position.title, rank: String(position.rank) });
    setTranslations(readTranslations(position.translations));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(id: string) {
    if (!confirm(t.positions.confirmDelete)) return;
    const result = await remove(id);
    if (result) setError(result);
  }

  // Many positions come from the directory import: a search and "only untranslated" help to go through them.
  const needle = query.trim().toLowerCase();
  const shown = items.filter((position) => {
    const own = readTranslations(position.translations);
    if (onlyUntranslated && CONTENT_LOCALES.every((code) => hasTranslation(own, code, ["title"]))) return false;
    if (!needle) return true;
    return [position.title, own.kk?.title, own.ko?.title].some((text) => text?.toLowerCase().includes(needle));
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{t.positions.title}</h1>
        <p className="text-sm text-gray-500">{t.positions.subtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <div>
          <span className="mb-1 block text-sm text-gray-700">{t.positions.name}</span>
          <TriLangInput
            field="title"
            russian={form.title}
            translations={translations}
            onRussian={(title) => setForm({ ...form, title })}
            onTranslations={setTranslations}
            maxLength={150}
          />
        </div>
        <div className="flex items-end gap-3">
          <div>
            <label className="mb-1 block text-sm text-gray-700">{t.positions.rank}</label>
            <input
              type="number"
              min={0}
              max={1000}
              value={form.rank}
              onChange={(e) => setForm({ ...form, rank: e.target.value })}
              className="w-24 rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
            />
          </div>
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
        </div>
      </form>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.positions.filter}
          className="w-72 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900"
        />
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={onlyUntranslated} onChange={(e) => setOnlyUntranslated(e.target.checked)} />
          {t.positions.untranslated}
        </label>
      </div>

      {isLoading ? (
        <p className="text-sm text-gray-500">{t.common.loading}</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-gray-500">{t.common.nothingFound}</p>
      ) : (
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {shown.map((position) => {
            const own = readTranslations(position.translations);
            return (
              <div key={position.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0 text-sm text-gray-800">
                  <p>
                    {position.title}
                    <span className="ml-2 text-xs text-gray-500">{fill(t.positions.rankValue, { rank: position.rank })}</span>
                  </p>
                  {(own.kk?.title || own.ko?.title) && (
                    <p className="text-xs text-gray-500">{[own.kk?.title, own.ko?.title].filter(Boolean).join(" · ")}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button onClick={() => startEdit(position)} className="text-sm text-brand-700 hover:underline dark:text-brand-300">
                    {t.common.edit}
                  </button>
                  <button onClick={() => handleDelete(position.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
                    {t.common.delete}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
