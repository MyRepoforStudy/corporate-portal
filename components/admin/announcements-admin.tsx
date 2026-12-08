"use client";

import { useState, type FormEvent } from "react";
import type { Announcement } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";

const emptyForm = { title: "", order: "0" };

export function AnnouncementsAdmin() {
  const { t } = useAdminI18n();
  const { items, isLoading, create, update, remove } = useCrudList<Announcement>("/api/announcements");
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
    if (!form.title.trim()) {
      // The Russian text is the required one; the form may be on another language's tab.
      setLang("ru");
      return;
    }
    const payload = { title: form.title, order: Number(form.order), translations };
    const result = editingId ? await update(editingId, payload) : await create(payload);
    if (result) {
      setError(result);
      return;
    }
    reset();
  }

  function startEdit(announcement: Announcement) {
    setEditingId(announcement.id);
    setForm({ title: announcement.title, order: String(announcement.order) });
    setTranslations(readTranslations(announcement.translations));
    setLang("ru");
  }

  async function handleDelete(id: string) {
    if (!confirm(t.announcements.confirmDelete)) return;
    const result = await remove(id);
    if (result) setError(result);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{t.announcements.title}</h1>
        <p className="text-sm text-gray-500">{t.announcements.subtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <LangTabs value={lang} onChange={setLang} translations={translations} />
        <textarea
          placeholder={t.announcements.text}
          value={langValue(translations, lang, "title", form.title)}
          onChange={(e) =>
            lang === "ru"
              ? setForm({ ...form, title: e.target.value })
              : setTranslations(withTranslation(translations, lang, "title", e.target.value))
          }
          rows={3}
          maxLength={1000}
          className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required={lang === "ru"}
        />
        <input
          type="number"
          min={0}
          placeholder={t.common.orderPlaceholder}
          value={form.order}
          onChange={(e) => setForm({ ...form, order: e.target.value })}
          className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm sm:w-48"
        />

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            {editingId ? t.common.save : t.announcements.add}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
            >
              {t.common.cancel}
            </button>
          )}
        </div>
      </form>

      {isLoading ? (
        <p className="text-sm text-gray-500">{t.common.loading}</p>
      ) : (
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {items.map((announcement) => (
            <div key={announcement.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
              <p className="whitespace-pre-line text-sm text-gray-900">{announcement.title}</p>
              <div className="flex shrink-0 items-center gap-3">
                <button onClick={() => startEdit(announcement)} className="text-sm text-brand-700 hover:underline dark:text-brand-300">
                  {t.common.edit}
                </button>
                <button onClick={() => handleDelete(announcement.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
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
