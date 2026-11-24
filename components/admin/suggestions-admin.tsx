"use client";

import { useState } from "react";
import Link from "next/link";
import { Bug, Lightbulb } from "lucide-react";
import type { Suggestion } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";

type Row = Suggestion & { author: { displayName: string; email: string } };
type Filter = "NEW" | "DONE" | "ALL";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "NEW", label: "Новые" },
  { value: "DONE", label: "Сделанные" },
  { value: "ALL", label: "Все" },
];

function KindBadge({ kind }: { kind: Row["kind"] }) {
  return kind === "BUG" ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800 dark:bg-rose-900/50 dark:text-rose-200">
      <Bug className="h-3 w-3" aria-hidden="true" />
      Ошибка
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
      <Lightbulb className="h-3 w-3" aria-hidden="true" />
      Идея
    </span>
  );
}

export function SuggestionsAdmin() {
  const { items, isLoading, update, remove } = useCrudList<Row>("/api/admin/suggestions");
  const [filter, setFilter] = useState<Filter>("NEW");
  const [error, setError] = useState<string | null>(null);

  const counts: Record<Filter, number> = {
    NEW: items.filter((item) => item.status === "NEW").length,
    DONE: items.filter((item) => item.status === "DONE").length,
    ALL: items.length,
  };
  const shown = filter === "ALL" ? items : items.filter((item) => item.status === filter);

  async function setStatus(row: Row, status: Row["status"]) {
    setError(null);
    const result = await update(row.id, { status });
    if (result) setError(result);
  }

  async function handleDelete(row: Row) {
    if (!confirm("Удалить это сообщение?")) return;
    setError(null);
    const result = await remove(row.id);
    if (result) setError(result);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Предложения сотрудников</h1>
        <p className="text-sm text-gray-500">
          Что прислали через кнопку «Предложить улучшение»: идеи и сообщения об ошибках, с автором и страницей,
          откуда отправлено. О каждом новом сообщении администраторам приходит уведомление.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={`rounded-full px-3 py-1.5 text-sm transition ${
              filter === value ? "bg-brand-600 font-medium text-white" : "bg-white text-gray-700 ring-1 ring-inset ring-gray-200 hover:bg-gray-50"
            }`}
          >
            {label} ({counts[value]})
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {isLoading ? (
        <p className="text-sm text-gray-500">Загрузка...</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-gray-500">
          {filter === "NEW" ? "Новых сообщений нет." : filter === "DONE" ? "Сделанных пока нет." : "Сообщений пока нет."}
        </p>
      ) : (
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {shown.map((row) => (
            <div key={row.id} className={`space-y-2 px-4 py-3 ${row.status === "DONE" ? "opacity-70" : ""}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                <KindBadge kind={row.kind} />
                {row.status === "DONE" && (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 font-medium text-green-800 dark:bg-green-900/50 dark:text-green-200">
                    Сделано
                  </span>
                )}
                <span className="font-medium text-gray-700">{row.author.displayName}</span>
                <a href={`mailto:${row.author.email}`} className="hover:underline">
                  {row.author.email}
                </a>
                <span>{new Date(row.createdAt).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" })}</span>
                {row.pagePath && (
                  <Link href={row.pagePath} className="font-mono text-brand-700 hover:underline dark:text-brand-300">
                    {row.pagePath}
                  </Link>
                )}
              </div>
              <p className="whitespace-pre-line break-words text-sm text-gray-900">{row.text}</p>
              <div className="flex items-center gap-3">
                {row.status === "NEW" ? (
                  <button
                    onClick={() => setStatus(row, "DONE")}
                    className="text-sm text-brand-700 hover:underline dark:text-brand-300"
                  >
                    Отметить «Сделано»
                  </button>
                ) : (
                  <button onClick={() => setStatus(row, "NEW")} className="text-sm text-gray-700 hover:underline">
                    Вернуть в новые
                  </button>
                )}
                <button onClick={() => handleDelete(row)} className="text-sm text-red-600 hover:underline dark:text-red-400">
                  Удалить
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
