"use client";

import { useRef, useState, type FormEvent } from "react";
import { FileText, X } from "lucide-react";
import type { Document } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";

const emptyForm = { title: "", description: "", fileUrl: "", fileName: "", order: "0" };
const FIELDS = ["title", "description"] as const;

export function DocumentsAdmin() {
  const { t } = useAdminI18n();
  const { items, isLoading, create, update, remove } = useCrudList<Document>("/api/documents");
  const [form, setForm] = useState(emptyForm);
  const [translations, setTranslations] = useState<Translations>({});
  const [lang, setLang] = useState<EditLang>("ru");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setIsUploading(true);

    const body = new FormData();
    body.append("document", file);

    const res = await fetch("/api/documents/upload", { method: "POST", body });
    setIsUploading(false);

    if (!res.ok) {
      const responseBody = await res.json().catch(() => null);
      setError(responseBody?.error ?? t.documents.uploadFailed);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const { url, name } = await res.json();
    setForm((f) => ({ ...f, fileUrl: url, fileName: name }));
  }

  function reset() {
    setEditingId(null);
    setForm(emptyForm);
    setTranslations({});
    setLang("ru");
    if (fileInputRef.current) fileInputRef.current.value = "";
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
      description: form.description,
      fileUrl: form.fileUrl,
      fileName: form.fileName,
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

  function startEdit(document: Document) {
    setEditingId(document.id);
    setForm({
      title: document.title,
      description: document.description ?? "",
      fileUrl: document.fileUrl,
      fileName: document.fileName,
      order: String(document.order),
    });
    setTranslations(readTranslations(document.translations));
    setLang("ru");
  }

  async function handleDelete(id: string) {
    if (!confirm(t.documents.confirmDelete)) return;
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
        <h1 className="text-xl font-semibold text-gray-900">{t.documents.title}</h1>
        <p className="text-sm text-gray-500">{t.documents.subtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <LangTabs value={lang} onChange={setLang} translations={translations} fields={FIELDS} />
        <input
          type="text"
          placeholder={t.documents.name}
          value={langValue(translations, lang, "title", form.title)}
          onChange={(e) => setText("title", e.target.value)}
          maxLength={150}
          className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required={lang === "ru"}
        />
        <input
          type="text"
          placeholder={t.documents.description}
          value={langValue(translations, lang, "description", form.description)}
          onChange={(e) => setText("description", e.target.value)}
          maxLength={300}
          className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
        />

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">{t.documents.file}</label>
          <div className="flex items-center gap-3">
            {form.fileName && (
              <span className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-600">
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-[220px] truncate">{form.fileName}</span>
              </span>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
              onChange={handleFileChange}
              className="text-sm"
            />
            {isUploading && <span className="text-xs text-gray-500">{t.common.loading}</span>}
            {form.fileUrl && !isUploading && (
              <button
                type="button"
                onClick={() => {
                  setForm((f) => ({ ...f, fileUrl: "", fileName: "" }));
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="flex items-center gap-1 text-xs text-red-600 dark:text-red-400 hover:underline"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                {t.common.remove}
              </button>
            )}
          </div>
        </div>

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
            disabled={isUploading}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {editingId ? t.common.save : t.documents.add}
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
          {items.map((document) => (
            <div key={document.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900">{document.title}</p>
                <p className="flex items-center gap-1 text-xs text-gray-500">
                  <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {document.fileName}
                  {document.description && ` · ${document.description}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <button onClick={() => startEdit(document)} className="text-sm text-brand-700 hover:underline dark:text-brand-300">
                  {t.common.edit}
                </button>
                <button onClick={() => handleDelete(document.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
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
