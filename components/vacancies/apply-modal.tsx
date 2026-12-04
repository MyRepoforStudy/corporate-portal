"use client";

import { Fragment, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { FileText, Lock, Paperclip, X } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import type { Applicant } from "@/lib/vacancy-email";
import { useModalClose } from "@/lib/hooks/use-modal-close";
import { RESUME_EXTENSIONS, RESUME_MAX_BYTES } from "@/lib/resume-file";
import { COVER_LETTER_MAX } from "@/lib/job-postings";

/** Exactly what the e-mail to HR will carry about the employee (built by the same applicantFromUser). */
export type ApplicantPreview = Applicant;

type ModalDict = Dictionary["vacancies"]["modal"];

const ACCEPT = RESUME_EXTENSIONS.map((extension) => `.${extension}`).join(",");

/** The same checks the server makes on the name and size, so most mistakes show up before the upload. */
function fileProblem(file: File): "errorEmpty" | "errorTooBig" | "errorFormat" | null {
  const extension = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
  if (!RESUME_EXTENSIONS.includes(extension)) return "errorFormat";
  if (file.size === 0) return "errorEmpty";
  if (file.size > RESUME_MAX_BYTES) return "errorTooBig";
  return null;
}

const MORPH_MS = 380;

/**
 * The window grows out of the button that opened it: a red shape flies from the button to the window's place and
 * takes the window's colour, then the window shows in it. Only when the button is known and motion is welcome.
 */
function useGrowFrom(origin: DOMRect | null | undefined) {
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || !origin || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = el.getBoundingClientRect();
    const background = getComputedStyle(el).backgroundColor;
    // The window's own rise (.modal-panel) is called off; its closing animation still works (another name).
    el.getAnimations().forEach((animation) => animation.cancel());
    el.style.opacity = "0";

    const ghost = document.createElement("div");
    ghost.setAttribute("aria-hidden", "true");
    Object.assign(ghost.style, {
      position: "fixed",
      zIndex: "30",
      pointerEvents: "none",
      left: `${to.left}px`,
      top: `${to.top}px`,
      width: `${to.width}px`,
      height: `${to.height}px`,
      borderRadius: "12px",
      background,
      boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
    });
    document.body.appendChild(ghost);

    const flight = ghost.animate(
      [
        {
          left: `${origin.left}px`,
          top: `${origin.top}px`,
          width: `${origin.width}px`,
          height: `${origin.height}px`,
          borderRadius: "6px",
          backgroundColor: "#d80010",
        },
        { backgroundColor: "#d80010", offset: 0.25 },
        {
          left: `${to.left}px`,
          top: `${to.top}px`,
          width: `${to.width}px`,
          height: `${to.height}px`,
          borderRadius: "12px",
          backgroundColor: background,
        },
      ],
      { duration: MORPH_MS, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
    );
    let fade: Animation | null = null;
    flight.onfinish = () => {
      el.style.opacity = "";
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: "ease-out" });
      fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: "ease-out", fill: "forwards" });
      fade.onfinish = () => ghost.remove();
    };

    return () => {
      flight.cancel();
      fade?.cancel();
      ghost.remove();
      el.style.opacity = "";
    };
    // The window grows only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return panel;
}

/** «Резюме отправлено»: a circle is drawn, then a tick in it (.check-draw in globals.css). */
function SentCheck() {
  return (
    <span className="relative flex h-16 w-16 items-center justify-center">
      <span className="fade-in absolute inset-0 rounded-full bg-green-50 dark:bg-green-950/40" aria-hidden="true" />
      <svg
        viewBox="0 0 52 52"
        className="check-draw relative h-12 w-12 text-green-600 dark:text-green-400"
        aria-hidden="true"
      >
        <circle cx="26" cy="26" r="23" fill="none" stroke="currentColor" strokeWidth="2.5" pathLength={1} />
        <path
          d="M15.5 27 L23 34.5 L37 19.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
        />
      </svg>
    </span>
  );
}

function errorForStatus(status: number | undefined, dict: ModalDict): string {
  switch (status) {
    case 400:
      return dict.errorBroken;
    case 404:
      return dict.errorClosed;
    case 413:
      return dict.errorTooBig;
    case 429:
      return dict.errorTooMany;
    case 503:
      return dict.errorNotConfigured;
    default:
      return dict.errorSend;
  }
}

export function ApplyModal({
  posting,
  applicant,
  dict,
  origin,
  onClose,
}: {
  posting: { id: string; title: string; department: string | null };
  applicant: ApplicantPreview;
  dict: ModalDict;
  /** The button that opened the window (its place on screen): the window grows out of it. */
  origin?: DOMRect | null;
  onClose: () => void;
}) {
  const panel = useGrowFrom(origin);
  const [file, setFile] = useState<File | null>(null);
  const [letter, setLetter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"form" | "sending" | "sent">("form");
  const fileInput = useRef<HTMLInputElement>(null);

  // A stray Escape or a click beside the window must not throw away a chosen file and a written letter.
  const dirty = phase !== "sent" && (file !== null || letter.trim() !== "");
  const { closing, close } = useModalClose(onClose, { closeOnEscape: !dirty });
  const sending = phase === "sending";

  const rows: [string, string | null][] = [
    [dict.fieldName, applicant.fullName],
    [dict.fieldPosition, applicant.position],
    [dict.fieldDepartment, applicant.department],
    [dict.fieldEmail, applicant.email],
    [dict.fieldPhone, applicant.phone],
    [dict.fieldLocation, applicant.location],
    [dict.fieldLogin, applicant.login],
  ];

  function pickFile(next: File | null) {
    if (!next) return; // the file dialog was cancelled: keep what was chosen before
    const problem = fileProblem(next);
    if (problem) {
      setError(dict[problem]);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setError(null);
    setFile(next);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (phase !== "form") return;
    if (!file) {
      setError(dict.errorNoFile);
      return;
    }
    const problem = fileProblem(file);
    if (problem) {
      setError(dict[problem]);
      return;
    }

    setError(null);
    setPhase("sending");
    const body = new FormData();
    body.append("resume", file);
    body.append("coverLetter", letter.trim());

    let status: number | undefined;
    try {
      const res = await fetch(`/api/vacancies/${posting.id}/apply`, { method: "POST", body });
      if (res.ok) {
        setPhase("sent");
        return;
      }
      status = res.status;
    } catch {
      status = undefined; // offline, or the connection broke
    }
    setPhase("form");
    setError(errorForStatus(status, dict));
  }

  return (
    <div
      className={`modal-overlay fixed inset-0 z-20 flex items-center justify-center bg-black/30 p-4 ${closing ? "is-closing" : ""}`}
      onClick={() => {
        if (!dirty) close();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="apply-modal-title"
        className="modal-panel flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
          <div className="min-w-0">
            <h2 id="apply-modal-title" className="text-lg font-semibold text-gray-900">
              {dict.title}
            </h2>
            <p className="text-sm text-gray-600">
              {posting.title}
              {posting.department && <span className="text-gray-500"> · {posting.department}</span>}
            </p>
          </div>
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

        {phase === "sent" ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center" role="status">
            <SentCheck />
            <p className="reveal mt-1 text-base font-medium text-gray-900" style={{ animationDelay: "0.45s" }}>
              {dict.sent}
            </p>
            <p className="reveal text-sm text-gray-500" style={{ animationDelay: "0.55s" }}>
              {posting.title}
            </p>
            <button
              type="button"
              onClick={close}
              className="reveal mt-3 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              style={{ animationDelay: "0.65s" }}
            >
              {dict.close}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
              <section>
                <p className="mb-1.5 text-sm font-medium text-gray-700">{dict.yourData}</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-gray-50 px-3 py-2.5 text-sm">
                  {rows.map(([label, value]) => (
                    <Fragment key={label}>
                      <dt className="text-gray-500">{label}</dt>
                      <dd className={value ? "min-w-0 break-words text-gray-900" : "italic text-gray-400"}>
                        {value || dict.notSet}
                      </dd>
                    </Fragment>
                  ))}
                </dl>
              </section>

              <section>
                <p className="mb-1.5 text-sm font-medium text-gray-700">{dict.resumeLabel}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    disabled={sending}
                    className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <Paperclip className="h-4 w-4" aria-hidden="true" />
                    {file ? dict.changeFile : dict.chooseFile}
                  </button>
                  <span className={`flex min-w-0 flex-1 items-center gap-1.5 text-sm ${file ? "text-gray-900" : "text-gray-500"}`}>
                    {file && <FileText className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />}
                    <span className="truncate">{file ? file.name : dict.noFile}</span>
                  </span>
                </div>
                <input
                  ref={fileInput}
                  type="file"
                  accept={ACCEPT}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                />
                <p className="mt-1 text-xs text-gray-500">{dict.resumeHint}</p>
              </section>

              <section>
                <label htmlFor="apply-modal-letter" className="mb-1.5 block text-sm font-medium text-gray-700">
                  {dict.coverLetterLabel} <span className="font-normal text-gray-500">({dict.optional})</span>
                </label>
                <textarea
                  id="apply-modal-letter"
                  value={letter}
                  onChange={(e) => setLetter(e.target.value)}
                  maxLength={COVER_LETTER_MAX}
                  rows={5}
                  disabled={sending}
                  placeholder={dict.coverLetterPlaceholder}
                  className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                <p className="mt-0.5 text-right text-xs text-gray-400">
                  {letter.length}/{COVER_LETTER_MAX}
                </p>
              </section>

              <p className="flex items-start gap-2 text-xs text-gray-500">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {dict.privacy}
              </p>
              {error && (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-gray-100 px-6 py-3">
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
        )}
      </div>
    </div>
  );
}
