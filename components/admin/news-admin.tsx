"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FileText, Pin, X } from "lucide-react";
import type { News, NewsCategory } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import {
  CONTENT_LOCALES,
  hasTranslation,
  langValue,
  readTranslations,
  withTranslation,
  type EditLang,
  type Translations,
} from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { useI18n } from "@/components/i18n-provider";
import { LangTabs } from "@/components/admin/lang-tabs";
import { TriLangInput } from "@/components/admin/tri-lang-input";

const emptyForm = {
  title: "",
  content: "",
  imageUrl: "",
  documentUrl: "",
  documentName: "",
  isPublished: true,
  isPinned: false,
  categoryId: "",
};

const NEWS_FIELDS = ["title", "content"] as const;

function CategoryManager({ categories, onChanged }: { categories: NewsCategory[]; onChanged: () => void }) {
  const { t } = useAdminI18n();
  const { langTabs } = useI18n().dict;
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<NewsCategory | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingTranslations, setEditingTranslations] = useState<Translations>({});
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!newName.trim()) return;
    const res = await fetch("/api/news-categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim() }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error ?? t.news.categoryAddFailed);
      return;
    }
    setNewName("");
    setError(null);
    onChanged();
  }

  function startEdit(category: NewsCategory) {
    setEditing(category);
    setEditingName(category.name);
    setEditingTranslations(readTranslations(category.translations));
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!editing || !editingName.trim()) return;
    const res = await fetch(`/api/news-categories/${editing.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editingName.trim(), order: editing.order, translations: editingTranslations }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error ?? t.news.categoryRenameFailed);
      return;
    }
    setEditing(null);
    setError(null);
    onChanged();
  }

  async function handleDelete(id: string) {
    if (!confirm(t.news.confirmDeleteCategory)) return;
    const res = await fetch(`/api/news-categories/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error ?? t.news.categoryDeleteFailed);
      return;
    }
    if (editing?.id === id) setEditing(null);
    setError(null);
    onChanged();
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="mb-0.5 text-sm font-medium text-gray-900">{t.news.categories}</h2>
      <p className="mb-2 text-xs text-gray-500">{t.news.categoryHint}</p>
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => {
          const translations = readTranslations(cat.translations);
          const translated = CONTENT_LOCALES.filter((lang) => hasTranslation(translations, lang, ["name"]));
          return (
            <div
              key={cat.id}
              className={`flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-xs ${
                editing?.id === cat.id ? "border-brand-400 bg-brand-50 dark:bg-brand-900/30" : "border-gray-200"
              }`}
            >
              <button
                type="button"
                onClick={() => startEdit(cat)}
                className="text-gray-700 hover:text-brand-700 dark:hover:text-brand-300"
              >
                {cat.name}
              </button>
              {translated.length > 0 && (
                <span className="text-[10px] uppercase text-gray-400" title={langTabs.translated}>
                  {translated.join(" ")}
                </span>
              )}
              <button
                type="button"
                onClick={() => handleDelete(cat.id)}
                aria-label={t.news.deleteCategory}
                className="text-gray-400 hover:text-red-600 dark:hover:text-red-400"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {editing && (
        <form onSubmit={handleSave} className="mt-3 space-y-2 rounded-md border border-gray-200 p-3">
          <TriLangInput
            field="name"
            russian={editingName}
            translations={editingTranslations}
            onRussian={setEditingName}
            onTranslations={setEditingTranslations}
            maxLength={50}
            autoFocus
          />
          <div className="flex gap-2">
            <button type="submit" className="rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700">
              {t.common.save}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="rounded-md px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100">
              {t.common.cancel}
            </button>
          </div>
        </form>
      )}

      <form onSubmit={handleAdd} className="mt-2 flex gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t.news.newCategory}
          maxLength={50}
          className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900"
        />
        <button
          type="submit"
          className="shrink-0 rounded-md border border-gray-200 px-2.5 py-1.5 text-xs text-brand-700 hover:border-brand-300 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-900/40"
        >
          {t.news.addCategory}
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

export function NewsAdmin() {
  const { t } = useAdminI18n();
  const { items, isLoading, create, update, remove } = useCrudList<News>("/api/news");
  const [categories, setCategories] = useState<NewsCategory[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [translations, setTranslations] = useState<Translations>({});
  const [lang, setLang] = useState<EditLang>("ru");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingDocument, setIsUploadingDocument] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);

  async function loadCategories() {
    const res = await fetch("/api/news-categories");
    if (res.ok) setCategories(await res.json());
  }

  useEffect(() => {
    loadCategories();
  }, []);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setIsUploading(true);

    const body = new FormData();
    body.append("image", file);

    const res = await fetch("/api/news/upload", { method: "POST", body });
    setIsUploading(false);

    if (!res.ok) {
      const responseBody = await res.json().catch(() => null);
      setError(responseBody?.error ?? t.news.imageUploadFailed);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const { url } = await res.json();
    setForm((f) => ({ ...f, imageUrl: url }));
  }

  async function handleDocumentChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setIsUploadingDocument(true);

    const body = new FormData();
    body.append("document", file);

    const res = await fetch("/api/news/upload-document", { method: "POST", body });
    setIsUploadingDocument(false);

    if (!res.ok) {
      const responseBody = await res.json().catch(() => null);
      setError(responseBody?.error ?? t.news.documentUploadFailed);
      if (documentInputRef.current) documentInputRef.current.value = "";
      return;
    }

    const { url, name } = await res.json();
    setForm((f) => ({ ...f, documentUrl: url, documentName: name }));
  }

  function reset() {
    setEditingId(null);
    setForm(emptyForm);
    setTranslations({});
    setLang("ru");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (documentInputRef.current) documentInputRef.current.value = "";
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.title.trim() || !form.content.trim()) {
      // The Russian texts are the required ones; the form may be on another language's tab.
      setLang("ru");
      return;
    }
    const payload = { ...form, translations };
    const result = editingId ? await update(editingId, payload) : await create(payload);
    if (result) {
      setError(result);
      return;
    }
    reset();
  }

  function startEdit(item: News) {
    setEditingId(item.id);
    setForm({
      title: item.title,
      content: item.content,
      imageUrl: item.imageUrl ?? "",
      documentUrl: item.documentUrl ?? "",
      documentName: item.documentName ?? "",
      isPublished: item.isPublished,
      isPinned: item.isPinned,
      categoryId: item.categoryId ?? "",
    });
    setTranslations(readTranslations(item.translations));
    setLang("ru");
  }

  async function handleDelete(id: string) {
    if (!confirm(t.news.confirmDelete)) return;
    const result = await remove(id);
    if (result) setError(result);
  }

  function setText(field: (typeof NEWS_FIELDS)[number], text: string) {
    if (lang === "ru") setForm({ ...form, [field]: text });
    else setTranslations(withTranslation(translations, lang, field, text));
  }

  const categoryName = (id: string | null) => categories.find((cat) => cat.id === id)?.name;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">{t.news.title}</h1>

      <CategoryManager categories={categories} onChanged={loadCategories} />

      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <LangTabs value={lang} onChange={setLang} translations={translations} fields={NEWS_FIELDS} />
        <input
          type="text"
          placeholder={t.news.headline}
          value={langValue(translations, lang, "title", form.title)}
          onChange={(e) => setText("title", e.target.value)}
          maxLength={200}
          className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required={lang === "ru"}
        />
        <textarea
          placeholder={t.news.text}
          value={langValue(translations, lang, "content", form.content)}
          onChange={(e) => setText("content", e.target.value)}
          rows={4}
          maxLength={5000}
          className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required={lang === "ru"}
        />

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">{t.news.category}</label>
          <select
            value={form.categoryId}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm sm:w-64"
          >
            <option value="">{t.news.noCategory}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">{t.news.image}</label>
          <div className="flex items-center gap-3">
            {form.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={form.imageUrl}
                alt=""
                className="h-16 w-24 rounded-md border border-gray-200 object-cover"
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
            {form.imageUrl && !isUploading && (
              <button
                type="button"
                onClick={() => {
                  setForm((f) => ({ ...f, imageUrl: "" }));
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="text-xs text-red-600 dark:text-red-400 hover:underline"
              >
                {t.news.remove}
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">{t.news.document}</label>
          <div className="flex items-center gap-3">
            {form.documentName && (
              <span className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-600">
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-[180px] truncate">{form.documentName}</span>
              </span>
            )}
            <input
              ref={documentInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
              onChange={handleDocumentChange}
              className="text-sm"
            />
            {isUploadingDocument && <span className="text-xs text-gray-500">{t.common.loading}</span>}
            {form.documentUrl && !isUploadingDocument && (
              <button
                type="button"
                onClick={() => {
                  setForm((f) => ({ ...f, documentUrl: "", documentName: "" }));
                  if (documentInputRef.current) documentInputRef.current.value = "";
                }}
                className="flex items-center gap-1 text-xs text-red-600 dark:text-red-400 hover:underline"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                {t.news.remove}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
            />
            {t.news.published}
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.isPinned}
              onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
            />
            {t.news.pinned}
          </label>
        </div>
        {form.isPinned && <p className="text-xs text-gray-500">{t.news.pinnedHint}</p>}
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isUploading}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {editingId ? t.common.save : t.news.add}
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
        <div className="space-y-2">
          {items.map((item) => {
            const category = categoryName(item.categoryId);
            return (
              <div key={item.id} className="rounded-lg border border-gray-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex gap-3">
                    {item.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt=""
                        className="h-16 w-24 shrink-0 rounded-md border border-gray-200 object-cover"
                      />
                    )}
                    <div>
                      <p className="flex items-center gap-1.5 font-medium text-gray-900">
                        {item.isPinned && <Pin className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />}
                        {item.title}
                        {category && (
                          <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500">{category}</span>
                        )}
                        {!item.isPublished && (
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500">{t.news.draft}</span>
                        )}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-sm text-gray-600">{item.content}</p>
                      {item.documentName && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                          <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {item.documentName}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => startEdit(item)}
                      className="text-sm text-brand-700 hover:underline dark:text-brand-300"
                    >
                      {t.common.edit}
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="text-sm text-red-600 dark:text-red-400 hover:underline"
                    >
                      {t.common.delete}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
