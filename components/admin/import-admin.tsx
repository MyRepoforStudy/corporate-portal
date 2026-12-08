"use client";

import { useRef, useState, type FormEvent } from "react";
import { fill } from "@/lib/i18n/format";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { CodeText } from "@/components/admin/code-text";

interface ImportResult {
  created: number;
  updated: number;
  errors: { row: number; message: string }[];
  departmentsCreated: number;
  positionsCreated: number;
}

export function ImportAdmin() {
  const { t: dict } = useAdminI18n();
  const t = dict.imports;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError(t.chooseCsv);
      return;
    }

    setError(null);
    setResult(null);
    setIsSubmitting(true);

    const body = new FormData();
    body.append("file", file);

    try {
      const res = await fetch("/api/employees/import", { method: "POST", body });
      if (!res.ok) {
        const responseBody = await res.json().catch(() => null);
        setError(responseBody?.error ?? t.importFailed);
        return;
      }
      setResult(await res.json());
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch {
      setError(dict.common.networkError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{t.csvTitle}</h1>
        <p className="text-sm text-gray-500">
          <CodeText text={t.csvHelp} />
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
        <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="text-sm" />
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {isSubmitting ? t.importing : t.importButton}
        </button>
      </form>

      {result && (
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-900">
            {t.created} <span className="font-medium">{result.created}</span> · {t.updated}{" "}
            <span className="font-medium">{result.updated}</span> · {t.errors}{" "}
            <span className="font-medium">{result.errors.length}</span>
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {fill(t.newDepartments, { n: result.departmentsCreated })} ·{" "}
            {fill(t.newPositions, { n: result.positionsCreated })}
          </p>
          {result.errors.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-red-600 dark:text-red-400">
              {result.errors.map((e, i) => (
                <li key={i}>{fill(t.rowMessage, { row: e.row, message: e.message })}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
