"use client";

import { useState, type FormEvent } from "react";
import type { FaqItem } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";

const emptyForm = { question: "", answer: "", order: "0" };
const FIELDS = ["question", "answer"] as const;

export function FaqItemsAdmin() {
  const { t } = useAdminI18n();
  const { items, isLoading, create, update, remove } = useCrudList<FaqItem>("/api/faq-items");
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
    if (!form.question.trim() || !form.answer.trim()) {
      setLang("ru");
      return;
    }
    const payload = { question: form.question, answer: form.answer, order: Number(form.order), translations };
    const result = editingId ? await update(editingId, payload) : await create(payload);
    if (result) {
      setError(result);
      return;
    }
    reset();
  }

  function startEdit(item: FaqItem) {
    setEditingId(item.id);
    setForm({ question: item.question, answer: item.answer, order: String(item.order) });
    setTranslations(readTranslations(item.translations));
    setLang("ru");
  }

  async function handleDelete(id: string) {
    if (!confirm(t.compass.confirmDeleteQuestion)) return;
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
        <h2 className="text-lg font-semibold text-gray-900">{t.compass.faqTitle}</h2>
        <p className="text-sm text-gray-500">{t.compass.faqSubtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <LangTabs value={lang} onChange={setLang} translations={translations} fields={FIELDS} />
        <input
          type="text"
          placeholder={t.compass.question}
          value={langValue(translations, lang, "question", form.question)}
          onChange={(e) => setText("question", e.target.value)}
          maxLength={200}
          className="w-full rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm"
          required={lang === "ru"}
        />
        <textarea
          placeholder={t.compass.answer}
          value={langValue(translations, lang, "answer", form.answer)}
          onChange={(e) => setText("answer", e.target.value)}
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
            {editingId ? t.common.save : t.compass.addQuestion}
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
          {items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900">{item.question}</p>
                <p className="whitespace-pre-line text-xs text-gray-500">{item.answer}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <button onClick={() => startEdit(item)} className="text-sm text-brand-700 hover:underline dark:text-brand-300">
                  {t.common.edit}
                </button>
                <button onClick={() => handleDelete(item.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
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
