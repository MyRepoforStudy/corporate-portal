"use client";

import { useRef, useState, type ReactNode } from "react";
import type { BirthdayReport } from "@/lib/birthday-import";
import { fill } from "@/lib/i18n/format";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { CodeText } from "@/components/admin/code-text";

interface ImportResponse {
  applied: boolean;
  written: number;
  report: BirthdayReport;
}

function Details({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (count === 0) return null;
  return (
    <details className="rounded-md border border-gray-200 px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium text-gray-900">
        {title} ({count})
      </summary>
      <ul className="mt-2 space-y-1 text-sm text-gray-700">{children}</ul>
    </details>
  );
}

/** Admin -> Импорт: birthdays from an HR list (xlsx / csv). "Проверить" only reports, "Записать" writes. */
export function BirthdaysImportAdmin() {
  const { t: dict } = useAdminI18n();
  const t = dict.imports;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState<"check" | "apply" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResponse | null>(null);

  async function send(apply: boolean) {
    if (!file) {
      setError(t.chooseFile);
      return;
    }
    setError(null);
    setBusy(apply ? "apply" : "check");

    const body = new FormData();
    body.append("file", file);
    if (apply) body.append("apply", "1");
    if (overwrite) body.append("overwrite", "1");

    try {
      const res = await fetch("/api/admin/birthdays/import", { method: "POST", body });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? t.fileFailed);
        return;
      }
      setResult(data as ImportResponse);
    } catch {
      setError(dict.common.networkError);
    } finally {
      setBusy(null);
    }
  }

  function resetResult() {
    setResult(null);
    setError(null);
  }

  const report = result?.report;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">{t.birthdaysTitle}</h2>
        <p className="text-sm text-gray-500">
          <CodeText text={t.birthdaysHelp} />
        </p>
      </div>

      <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            resetResult();
          }}
          className="text-sm"
        />
        <label className="flex items-start gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={overwrite}
            onChange={(e) => {
              setOverwrite(e.target.checked);
              resetResult();
            }}
            className="mt-0.5 h-4 w-4 rounded border-gray-300"
          />
          <span>{t.overwrite}</span>
        </label>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void send(false)}
            disabled={busy !== null || !file}
            className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {busy === "check" ? t.checking : t.check}
          </button>
          {report && !result?.applied && report.toWrite > 0 && (
            <button
              type="button"
              onClick={() => void send(true)}
              disabled={busy !== null}
              className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {busy === "apply" ? t.writing : fill(t.write, { n: report.toWrite })}
            </button>
          )}
        </div>
      </div>

      {report && (
        <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
          {result?.applied ? (
            <p className="text-sm font-medium text-green-700 dark:text-green-400">
              {fill(t.written, { n: result.written })}
            </p>
          ) : (
            <p className="text-sm text-gray-900">
              {t.checkOnly}{" "}
              {report.toWrite > 0 ? (
                <>
                  {t.willWrite} <span className="font-medium">{report.toWrite}</span>.
                </>
              ) : (
                t.nothingToWrite
              )}
            </p>
          )}
          <p className="text-xs text-gray-500">
            {fill(t.stats, {
              rows: report.rowsInFile,
              unchanged: report.unchanged,
              notFound: report.notFound.length,
              ambiguous: report.ambiguous.length,
              differs: report.differs.length,
              invalid: report.invalid.length,
            })}
          </p>
          <p className="text-xs text-gray-500">
            {fill(result?.applied ? t.leftWithout : t.willBeLeftWithout, { n: report.withoutBirthday })}
          </p>

          <Details title={t.notFound} count={report.notFound.length}>
            {report.notFound.map((item) => (
              <li key={item.row}>
                {fill(t.rowMessage, { row: item.row, message: `${item.name} — ${item.value}` })}
                {item.suggestions.length > 0 && (
                  <span className="text-gray-500">{fill(t.looksLike, { names: item.suggestions.join("; ") })}</span>
                )}
              </li>
            ))}
          </Details>
          <Details title={t.ambiguous} count={report.ambiguous.length}>
            {report.ambiguous.map((item) => (
              <li key={item.row}>
                {fill(t.rowMessage, { row: item.row, message: `${item.name} — ${item.candidates.join("; ")}` })}
              </li>
            ))}
          </Details>
          <Details title={t.differs} count={report.differs.length}>
            {report.differs.map((item) => (
              <li key={item.rows.join("-")}>
                {fill(t.differsItem, { name: item.name, current: item.current, inFile: item.inFile })}
              </li>
            ))}
          </Details>
          <Details title={t.conflicts} count={report.conflicts.length}>
            {report.conflicts.map((item) => (
              <li key={item.name}>
                {item.name}: {item.rows.map((r) => fill(t.conflictRow, { row: r.row, value: r.value })).join("; ")}
              </li>
            ))}
          </Details>
          <Details title={t.approximate} count={report.approximate.length}>
            {report.approximate.map((item) => (
              <li key={item.row}>
                {fill(t.approximateItem, { row: item.row, inFile: item.inFile, inPortal: item.inPortal })}
              </li>
            ))}
          </Details>
          <Details title={t.duplicates} count={report.duplicates.length}>
            {report.duplicates.map((item) => (
              <li key={item.row}>{fill(t.duplicateItem, { row: item.row, ofRow: item.ofRow, name: item.name })}</li>
            ))}
          </Details>
          <Details title={t.invalid} count={report.invalid.length}>
            {report.invalid.map((item) => (
              <li key={item.row} className="text-red-600 dark:text-red-400">
                {fill(t.rowMessage, { row: item.row, message: item.message })}
              </li>
            ))}
          </Details>
        </div>
      )}
    </div>
  );
}
