"use client";

import { createContext, useCallback, useContext, useState, type FormEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Bug, Lightbulb, X, type LucideIcon } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { useModalClose } from "@/lib/hooks/use-modal-close";
import { useToast } from "@/components/ui/toast-provider";
import { SUGGESTION_MAX, SUGGESTION_MIN } from "@/lib/suggestions";

// "Предложить улучшение": a button at the bottom of the left menu (and an item of the profile menu on narrow
// screens, where there is no left menu) opens one shared window. What is sent goes to the admins
// (Admin -> Предложения) together with the author's name and the page it was sent from.

type SuggestionDict = Dictionary["suggestion"];
type Kind = "IDEA" | "BUG";

const OpenSuggestionContext = createContext<(() => void) | null>(null);

/** Opens the window; null outside SuggestionProvider. */
export function useOpenSuggestion(): (() => void) | null {
  return useContext(OpenSuggestionContext);
}

export function SuggestionProvider({ dict, children }: { dict: SuggestionDict; children: ReactNode }) {
  const pathname = usePathname();
  const [pagePath, setPagePath] = useState<string | null>(null);

  // The page is taken at the moment the window opens: that is the page the message is about.
  const open = useCallback(() => setPagePath(pathname || "/"), [pathname]);

  return (
    <OpenSuggestionContext.Provider value={open}>
      {children}
      {pagePath !== null && <SuggestionModal dict={dict} pagePath={pagePath} onClose={() => setPagePath(null)} />}
    </OpenSuggestionContext.Provider>
  );
}

/** The row at the bottom of the left menu; looks like the menu's links. */
export function SuggestionNavButton({ label }: { label: string }) {
  const open = useOpenSuggestion();
  if (!open) return null;
  return (
    <button
      type="button"
      onClick={open}
      className="relative z-10 flex w-full items-center gap-3 rounded-none px-3 py-2.5 text-left text-sm text-gray-600 transition-colors duration-200 hover:bg-gray-50 hover:text-gray-900"
    >
      <Lightbulb className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
}

function KindOption({
  icon: Icon,
  label,
  checked,
  onSelect,
}: {
  icon: LucideIcon;
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={`flex flex-1 items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm transition ${
        checked
          ? "border-brand-500 bg-brand-50 font-medium text-brand-700 dark:bg-brand-950/50 dark:text-brand-300"
          : "border-gray-300 text-gray-600 hover:bg-gray-50"
      }`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );
}

function SuggestionModal({
  dict,
  pagePath,
  onClose,
}: {
  dict: SuggestionDict;
  pagePath: string;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<Kind>("IDEA");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const showToast = useToast();

  // Once something is typed, only the buttons close the window (no Escape, no click beside it).
  const dirty = text.trim() !== "";
  const { closing, close } = useModalClose(onClose, { closeOnEscape: !dirty });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    const trimmed = text.trim();
    if (trimmed.length < SUGGESTION_MIN) {
      setError(dict.tooShort.replace("{min}", String(SUGGESTION_MIN)));
      return;
    }

    setError(null);
    setSending(true);
    let status: number | undefined;
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, text: trimmed, pagePath }),
      });
      if (res.ok) {
        showToast(dict.sent, "success");
        close();
        return;
      }
      status = res.status;
    } catch {
      status = undefined;
    }
    setSending(false);
    setError(status === 429 ? dict.errorTooMany : dict.errorSend);
  }

  return (
    <div
      className={`modal-overlay fixed inset-0 z-20 flex items-center justify-center bg-black/30 p-4 ${closing ? "is-closing" : ""}`}
      onClick={() => {
        if (!dirty) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="suggestion-modal-title"
        className="modal-panel w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 id="suggestion-modal-title" className="text-lg font-semibold text-gray-900">
            {dict.title}
          </h2>
          <button
            type="button"
            onClick={close}
            disabled={sending}
            aria-label={dict.close}
            className="shrink-0 text-gray-400 hover:text-gray-600 disabled:opacity-40"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mb-4 text-sm text-gray-500">{dict.intro}</p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div role="radiogroup" aria-label={dict.title} className="flex gap-2">
            <KindOption icon={Lightbulb} label={dict.kindIdea} checked={kind === "IDEA"} onSelect={() => setKind("IDEA")} />
            <KindOption icon={Bug} label={dict.kindBug} checked={kind === "BUG"} onSelect={() => setKind("BUG")} />
          </div>

          <div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={SUGGESTION_MAX}
              rows={5}
              disabled={sending}
              aria-label={kind === "BUG" ? dict.placeholderBug : dict.placeholderIdea}
              placeholder={kind === "BUG" ? dict.placeholderBug : dict.placeholderIdea}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
            <div className="mt-0.5 flex items-start justify-between gap-3 text-xs text-gray-400">
              <span className="min-w-0">
                {dict.pageNote}
                <span className="mt-0.5 block truncate font-mono text-gray-500">{pagePath}</span>
              </span>
              <span className="shrink-0">
                {text.length}/{SUGGESTION_MAX}
              </span>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={close}
              disabled={sending}
              className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-50"
            >
              {dict.cancel}
            </button>
            <button
              type="submit"
              disabled={sending}
              className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {sending ? dict.sending : dict.send}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
