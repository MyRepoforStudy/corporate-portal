"use client";

import { useState, type FormEvent } from "react";
import type { Room } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { fill } from "@/lib/i18n/format";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";

const emptyForm = { name: "", capacity: "", floor: "", equipment: "", isActive: true };
// The equipment translation is kept as typed, comma-separated (lib/i18n/content.ts pickLines with ",").
const FIELDS = ["name", "equipment"] as const;

export function RoomsAdmin() {
  const { t } = useAdminI18n();
  const { items, isLoading, create, update, remove } = useCrudList<Room>("/api/rooms");
  const [form, setForm] = useState(emptyForm);
  const [translations, setTranslations] = useState<Translations>({});
  const [lang, setLang] = useState<EditLang>("ru");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setEditingId(null);
    setForm(emptyForm);
    setTranslations({});
    setLang("ru");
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
      capacity: Number(form.capacity),
      floor: Number(form.floor),
      equipment: form.equipment
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      isActive: form.isActive,
      translations,
    };
    const result = editingId ? await update(editingId, payload) : await create(payload);
    if (result) {
      setError(result);
      return;
    }
    reset();
  }

  function startEdit(room: Room) {
    setEditingId(room.id);
    setForm({
      name: room.name,
      capacity: String(room.capacity),
      floor: String(room.floor),
      equipment: room.equipment.join(", "),
      isActive: room.isActive,
    });
    setTranslations(readTranslations(room.translations));
    setLang("ru");
  }

  async function handleDelete(id: string) {
    if (!confirm(t.rooms.confirmDelete)) return;
    const result = await remove(id);
    if (result) setError(result);
  }

  function setText(field: (typeof FIELDS)[number], text: string) {
    if (lang === "ru") setForm({ ...form, [field]: text });
    else setTranslations(withTranslation(translations, lang, field, text));
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">{t.rooms.title}</h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-2">
        <LangTabs value={lang} onChange={setLang} translations={translations} fields={FIELDS} className="sm:col-span-2" />
        <input
          type="text"
          placeholder={t.rooms.name}
          value={langValue(translations, lang, "name", form.name)}
          onChange={(e) => setText("name", e.target.value)}
          maxLength={150}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required={lang === "ru"}
        />
        <input
          type="number"
          min={1}
          placeholder={t.rooms.capacity}
          value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required
        />
        <input
          type="number"
          placeholder={t.rooms.floor}
          value={form.floor}
          onChange={(e) => setForm({ ...form, floor: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required
        />
        <input
          type="text"
          placeholder={lang === "ru" || !form.equipment ? t.rooms.equipment : form.equipment}
          value={langValue(translations, lang, "equipment", form.equipment)}
          onChange={(e) => setText("equipment", e.target.value)}
          maxLength={1000}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
        />
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            className="h-4 w-4 rounded border-gray-300"
          />
          {t.rooms.active}
        </label>

        {error && <p className="text-sm text-red-600 dark:text-red-400 sm:col-span-2">{error}</p>}

        <div className="flex gap-2 sm:col-span-2">
          <button
            type="submit"
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            {editingId ? t.common.save : t.rooms.add}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">
              {t.common.cancel}
            </button>
          )}
        </div>
      </form>

      {isLoading ? (
        <p className="text-sm text-gray-500">{t.common.loading}</p>
      ) : (
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {items.map((room) => (
            <div key={room.id} className="flex items-center justify-between px-4 py-2.5">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-gray-900">
                  {room.name}
                  {!room.isActive && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-normal text-gray-500">
                      {t.rooms.inactive}
                    </span>
                  )}
                </p>
                <p className="text-xs text-gray-500">
                  {fill(t.rooms.meta, { floor: room.floor, capacity: room.capacity })}
                  {room.equipment.length > 0 && ` · ${room.equipment.join(", ")}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <button onClick={() => startEdit(room)} className="text-sm text-brand-700 hover:underline dark:text-brand-300">
                  {t.common.edit}
                </button>
                <button onClick={() => handleDelete(room.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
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
