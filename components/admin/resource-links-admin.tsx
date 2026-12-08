"use client";

import { useState, type FormEvent } from "react";
import type { ResourceLink } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { RESOURCE_LINK_ICONS, RESOURCE_LINK_ICON_OPTIONS } from "@/lib/resource-link-icons";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";

const emptyForm = { title: "", url: "", description: "", icon: "Link", order: "0" };
const FIELDS = ["title", "description"] as const;

export function ResourceLinksAdmin() {
  const { t } = useAdminI18n();
  const { items, isLoading, create, update, remove } = useCrudList<ResourceLink>("/api/resource-links");
  const [form, setForm] = useState(emptyForm);
  const [translations, setTranslations] = useState<Translations>({});
  const [lang, setLang] = useState<EditLang>("ru");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const PreviewIcon = RESOURCE_LINK_ICONS[form.icon] ?? RESOURCE_LINK_ICONS.Link;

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
      setLang("ru");
      return;
    }
    const payload = {
      title: form.title,
      url: form.url,
      description: form.description,
      icon: form.icon,
      order: Number(form.order),
      translations,
    };
    const result = editingId ? await update(editingId, payload) : await create(payload);
    if (result) {
      setError(result);
      return;
    }
    reset();
  }

  function startEdit(link: ResourceLink) {
    setEditingId(link.id);
    setForm({
      title: link.title,
      url: link.url,
      description: link.description ?? "",
      icon: link.icon,
      order: String(link.order),
    });
    setTranslations(readTranslations(link.translations));
    setLang("ru");
  }

  async function handleDelete(id: string) {
    if (!confirm(t.resourceLinks.confirmDelete)) return;
    const result = await remove(id);
    if (result) setError(result);
  }

  function setText(field: (typeof FIELDS)[number], text: string) {
    if (lang === "ru") setForm({ ...form, [field]: text });
    else setTranslations(withTranslation(translations, lang, field, text));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{t.resourceLinks.title}</h1>
        <p className="text-sm text-gray-500">{t.resourceLinks.subtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-2">
        <LangTabs value={lang} onChange={setLang} translations={translations} fields={FIELDS} className="sm:col-span-2" />
        <input
          type="text"
          placeholder={t.resourceLinks.name}
          value={langValue(translations, lang, "title", form.title)}
          onChange={(e) => setText("title", e.target.value)}
          maxLength={100}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required={lang === "ru"}
        />
        <input
          type="url"
          placeholder="https://wiki.bank.local"
          value={form.url}
          onChange={(e) => setForm({ ...form, url: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required
        />
        <input
          type="text"
          placeholder={t.resourceLinks.description}
          value={langValue(translations, lang, "description", form.description)}
          onChange={(e) => setText("description", e.target.value)}
          maxLength={200}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
        />
        <input
          type="number"
          min={0}
          placeholder={t.common.orderPlaceholder}
          value={form.order}
          onChange={(e) => setForm({ ...form, order: e.target.value })}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
        />
        <div className="flex items-center gap-2 sm:col-span-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-gray-200 bg-gray-50 text-gray-600">
            <PreviewIcon className="h-4 w-4" aria-hidden="true" />
          </span>
          <select
            value={form.icon}
            onChange={(e) => setForm({ ...form, icon: e.target.value })}
            className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm sm:w-64"
          >
            {RESOURCE_LINK_ICON_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t.resourceLinks.icons[option.value] ?? option.label}
              </option>
            ))}
          </select>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400 sm:col-span-2">{error}</p>}

        <div className="flex gap-2 sm:col-span-2">
          <button
            type="submit"
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            {editingId ? t.common.save : t.resourceLinks.add}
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
          {items.map((link) => {
            const ItemIcon = RESOURCE_LINK_ICONS[link.icon] ?? RESOURCE_LINK_ICONS.Link;
            return (
              <div key={link.id} className="flex items-center justify-between px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-gray-50 text-gray-500">
                    <ItemIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{link.title}</p>
                    <p className="text-xs text-gray-500">
                      {link.url}
                      {link.description && ` · ${link.description}`}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button onClick={() => startEdit(link)} className="text-sm text-brand-700 hover:underline dark:text-brand-300">
                    {t.common.edit}
                  </button>
                  <button onClick={() => handleDelete(link.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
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
