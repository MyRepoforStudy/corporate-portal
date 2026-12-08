"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, RotateCcw } from "lucide-react";
import { RichText } from "@/components/about/rich-text";
import { fill } from "@/lib/i18n/format";
import { errorClass, linkButton, useKbApi } from "@/components/kb/kb-client";

export interface KbVersionItem {
  id: string;
  /** In the reader's language where the version has a translation. */
  title: string;
  content: string;
  author: string | null;
  /** "4 декабря 2026 г., 14:05" (Almaty time, the reader's language), made on the server. */
  when: string;
}

/** Saved versions of a page, newest first: open one to read it, restore it as the current text. */
export function KbHistory({ pageId, versions }: { pageId: string; versions: KbVersionItem[] }) {
  const router = useRouter();
  const { t, send } = useKbApi();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function restore(version: KbVersionItem) {
    if (!confirm(fill(t.confirmRestore, { when: version.when }))) return;
    setBusy(true);
    setError(null);
    const result = await send("POST", `/api/kb/pages/${pageId}/restore`, { versionId: version.id });
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    router.push(`/kb/page/${pageId}`);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {error && <p className={errorClass}>{error}</p>}
      <ol className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
        {versions.map((version, index) => {
          const expanded = open === version.id;
          return (
            <li key={version.id} data-version={version.id}>
              <div className="flex items-center gap-3 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : version.id)}
                  aria-expanded={expanded}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${expanded ? "" : "-rotate-90"}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm text-gray-900">
                      {version.when}
                      {index === 0 && (
                        <span className="ml-2 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700 dark:bg-green-950/40 dark:text-green-300">
                          {t.current}
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-gray-500">
                      {version.author ?? "—"} · «{version.title}»
                    </span>
                  </span>
                </button>
                {index > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => restore(version)}
                    className={`${linkButton} inline-flex shrink-0 items-center gap-1`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.restore}
                  </button>
                )}
              </div>
              {expanded && (
                <div className="border-t border-gray-100 bg-gray-50/50 px-6 py-4 dark:bg-gray-900/30">
                  {version.content.trim() ? (
                    <RichText text={version.content} />
                  ) : (
                    <p className="text-sm italic text-gray-500">{t.noText}</p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
