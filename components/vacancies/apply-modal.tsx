"use client";

import { Fragment, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, FileText, Lock, Paperclip, X } from "lucide-react";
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
  onClose,
}: {
  posting: { id: string; title: string; department: string | null };
  applicant: ApplicantPreview;
  dict: ModalDict;
  onClose: () => void;
}) {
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
            <CheckCircle2 className="h-12 w-12 text-green-600 dark:text-green-400" aria-hidden="true" />
            <p className="text-base font-medium text-gray-900">{dict.sent}</p>
            <p className="text-sm text-gray-500">{posting.title}</p>
            <button
              type="button"
              onClick={close}
              className="mt-3 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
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
