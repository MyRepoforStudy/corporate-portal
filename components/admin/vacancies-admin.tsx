"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, AlertTriangle, ImagePlus, Mail, Send } from "lucide-react";
import type { JobPosting } from "@prisma/client";
import { useCrudList } from "@/lib/hooks/use-crud-list";
import { useToast } from "@/components/ui/toast-provider";
import { RichText } from "@/components/about/rich-text";
import { DepartmentIcon } from "@/components/org-structure/department-icon";
import { isPostingOpen } from "@/lib/job-postings";
import type { VacancySettings } from "@/lib/vacancy-settings";
import type { VacancyInfo } from "@/lib/vacancy-info-types";
import { VacancyInfoAdmin } from "@/components/admin/vacancy-info-admin";
import { fill, formatDateShort } from "@/lib/i18n/format";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";

type Posting = JobPosting & { department: { id: string; name: string; icon: string | null } | null };
type DepartmentOption = { id: string; name: string };

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";

const emptyForm = {
  title: "",
  departmentId: "",
  location: "",
  description: "",
  closesAt: "",
  /** The cover photo (/uploads/...), "" = none. */
  imageUrl: "",
  isOpen: true,
};
type Form = typeof emptyForm;
const FIELDS = ["title", "location", "description"] as const;

const IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/gif";

/** Uploads a photo for a vacancy; returns its address, or the reason it was refused. */
async function uploadPhoto(file: File, fallbackError: string): Promise<{ url: string } | { error: string }> {
  const body = new FormData();
  body.append("image", file);
  const res = await fetch("/api/admin/vacancies/upload", { method: "POST", body }).catch(() => null);
  if (!res || !res.ok) {
    return { error: (res && (await res.json().catch(() => null))?.error) || fallbackError };
  }
  return { url: (await res.json()).url as string };
}

/** A deadline is stored as 00:00 UTC of its day: "2026-12-01T00:00:00.000Z" -> "2026-12-01". */
const dayInput = (value: Date | string | null) => (value ? new Date(value).toISOString().slice(0, 10) : "");

/** The form as the API takes it; translations are left out when not given (the stored ones stay). */
function toPayload(form: Form, translations?: Translations) {
  return {
    title: form.title,
    departmentId: form.departmentId || null,
    location: form.location || null,
    description: form.description,
    closesAt: form.closesAt || null,
    imageUrl: form.imageUrl || null,
    isOpen: form.isOpen,
    ...(translations ? { translations } : {}),
  };
}

async function errorText(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  const fieldErrors = body?.details?.fieldErrors as Record<string, string[]> | undefined;
  const first = fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined;
  return first ?? body?.error ?? fallback;
}

function MailSettings({
  initial,
  mailServer,
  mailSender,
}: {
  initial: VacancySettings;
  /** Host name of the mail server, null when SMTP_HOST is not set. */
  mailServer: string | null;
  /** The From address (SMTP_FROM, else SMTP_USER). */
  mailSender: string | null;
}) {
  const { t } = useAdminI18n();
  const showToast = useToast();
  const [saved, setSaved] = useState(initial.hrEmail ?? "");
  const [email, setEmail] = useState(initial.hrEmail ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = email.trim() !== saved;
  const accepting = Boolean(saved) && Boolean(mailServer);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSaving(true);
    const res = await fetch("/api/admin/vacancies/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hrEmail: email.trim() }),
    });
    setIsSaving(false);
    if (!res.ok) {
      setError(await errorText(res, t.common.somethingWrong));
      return;
    }
    const next = (await res.json()) as VacancySettings;
    setSaved(next.hrEmail ?? "");
    setEmail(next.hrEmail ?? "");
    showToast(next.hrEmail ? t.vacancies.mailSaved : t.vacancies.mailRemoved, "success");
  }

  async function sendTest() {
    setError(null);
    setIsTesting(true);
    const res = await fetch("/api/admin/vacancies/test-email", { method: "POST" });
    setIsTesting(false);
    if (!res.ok) {
      setError(await errorText(res, t.common.somethingWrong));
      return;
    }
    showToast(fill(t.vacancies.testSent, { email: saved }), "success");
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex items-center gap-2">
        <Mail className="h-4 w-4 text-brand-600" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-gray-900">{t.vacancies.mailTitle}</h2>
      </div>
      <p className="text-xs text-gray-500">{t.vacancies.mailHint}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="hr@example.kz"
          className={`${inputClass} sm:max-w-sm`}
        />
        <button
          type="submit"
          disabled={isSaving || !dirty}
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {isSaving ? t.common.saving : t.common.save}
        </button>
        <button
          type="button"
          onClick={sendTest}
          disabled={isTesting || !saved || !mailServer || dirty}
          title={dirty ? t.vacancies.saveFirst : undefined}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {isTesting ? t.vacancies.sending : t.vacancies.sendTest}
        </button>
      </div>

      <div className="space-y-1 text-sm">
        {mailServer ? (
          <p className="flex items-center gap-2 text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {fill(t.vacancies.serverOk, { server: mailServer })}
            {mailSender ? fill(t.vacancies.serverSender, { sender: mailSender }) : ""}
          </p>
        ) : (
          <p className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.vacancies.serverMissing}</span>
          </p>
        )}
        {mailServer && !mailSender && (
          <p className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.vacancies.senderMissing}</span>
          </p>
        )}
        {accepting ? (
          <p className="flex items-center gap-2 text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {fill(t.vacancies.accepting, { email: saved })}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t.vacancies.notAccepting}
            {!saved ? t.vacancies.noHrEmail : ""}.
          </p>
        )}
      </div>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
}

function StatusBadge({ posting }: { posting: Posting }) {
  const { t } = useAdminI18n();
  if (!posting.isOpen) {
    return <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">{t.vacancies.statusClosed}</span>;
  }
  if (!isPostingOpen(posting)) {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
        {t.vacancies.statusExpired}
      </span>
    );
  }
  return (
    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800 dark:bg-green-900/50 dark:text-green-200">
      {t.vacancies.statusOpen}
    </span>
  );
}

export function VacanciesAdmin({
  initialSettings,
  mailServer,
  mailSender,
  info,
}: {
  initialSettings: VacancySettings;
  mailServer: string | null;
  mailSender: string | null;
  /** «Работа в БНК» on the vacancies page: what is saved (or the default text) and its heading. */
  info: { initial: VacancyInfo; saved: boolean; previewTitle: string };
}) {
  const { t, locale } = useAdminI18n();
  const { items, isLoading, create, update, remove } = useCrudList<Posting>("/api/admin/vacancies");
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [form, setForm] = useState<Form>(emptyForm);
  const [translations, setTranslations] = useState<Translations>({});
  const [lang, setLang] = useState<EditLang>("ru");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploading, setUploading] = useState<"cover" | "inline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch("/api/departments")
      .then((res) => (res.ok ? res.json() : []))
      .then((list: DepartmentOption[]) => setDepartments(list.map(({ id, name }) => ({ id, name }))))
      .catch(() => setDepartments([]));
  }, []);

  function reset() {
    setEditingId(null);
    setForm(emptyForm);
    setTranslations({});
    setLang("ru");
    setError(null);
    setPreview(false);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.title.trim() || !form.description.trim()) {
      // The Russian texts are the required ones; the form may be on another language's tab.
      setLang("ru");
      setPreview(false);
      return;
    }
    setIsSaving(true);
    const payload = toPayload(form, translations);
    const result = editingId ? await update(editingId, payload) : await create(payload);
    setIsSaving(false);
    if (result) {
      setError(result);
      return;
    }
    reset();
  }

  function setText(field: (typeof FIELDS)[number], text: string) {
    if (lang === "ru") setForm((current) => ({ ...current, [field]: text }));
    else setTranslations((current) => withTranslation(current, lang, field, text));
  }

  async function setCover(file: File) {
    setError(null);
    setUploading("cover");
    const result = await uploadPhoto(file, t.common.photoUploadFailed);
    setUploading(null);
    if (coverInput.current) coverInput.current.value = "";
    if ("error" in result) setError(result.error);
    else setForm((current) => ({ ...current, imageUrl: result.url }));
  }

  /** Uploads a photo and puts ![](address) on a line of its own at the cursor (at the end while previewing). */
  async function insertPhoto(file: File) {
    setError(null);
    setUploading("inline");
    const result = await uploadPhoto(file, t.common.photoUploadFailed);
    setUploading(null);
    if (photoInput.current) photoInput.current.value = "";
    if ("error" in result) {
      setError(result.error);
      return;
    }
    const area = preview ? null : descriptionRef.current;
    const text = langValue(translations, lang, "description", form.description);
    const before = text.slice(0, area ? area.selectionStart : text.length).replace(/\s+$/, "");
    const after = text.slice(area ? area.selectionEnd : text.length).replace(/^\s+/, "");
    setText("description", `${before}${before ? "\n\n" : ""}![](${result.url})${after ? "\n\n" : ""}${after}`);
  }

  function startEdit(posting: Posting) {
    setEditingId(posting.id);
    setError(null);
    setPreview(false);
    setForm({
      title: posting.title,
      departmentId: posting.departmentId ?? "",
      location: posting.location ?? "",
      description: posting.description,
      closesAt: dayInput(posting.closesAt),
      imageUrl: posting.imageUrl ?? "",
      isOpen: posting.isOpen,
    });
    setTranslations(readTranslations(posting.translations));
    setLang("ru");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleOpen(posting: Posting) {
    const result = await update(
      posting.id,
      toPayload({
        title: posting.title,
        departmentId: posting.departmentId ?? "",
        location: posting.location ?? "",
        description: posting.description,
        closesAt: dayInput(posting.closesAt),
        imageUrl: posting.imageUrl ?? "",
        isOpen: !posting.isOpen,
      })
    );
    if (result) setError(result);
  }

  async function handleDelete(posting: Posting) {
    if (!confirm(fill(t.vacancies.confirmDelete, { title: posting.title }))) return;
    const result = await remove(posting.id);
    if (result) setError(result);
    if (editingId === posting.id) reset();
  }

  const description = langValue(translations, lang, "description", form.description);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{t.vacancies.title}</h1>
        <p className="text-sm text-gray-500">{t.vacancies.subtitle}</p>
      </div>

      <MailSettings initial={initialSettings} mailServer={mailServer} mailSender={mailSender} />

      <VacancyInfoAdmin initial={info.initial} saved={info.saved} previewTitle={info.previewTitle} />

      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-gray-900">
          {editingId ? t.vacancies.editPosting : t.vacancies.newPosting}
        </h2>
        <LangTabs value={lang} onChange={setLang} translations={translations} fields={FIELDS} />
        <input
          placeholder={lang === "ru" || !form.title ? t.vacancies.postingTitle : form.title}
          value={langValue(translations, lang, "title", form.title)}
          onChange={(e) => setText("title", e.target.value)}
          minLength={lang === "ru" ? 3 : undefined}
          maxLength={150}
          className={inputClass}
          required={lang === "ru"}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs text-gray-500">{t.vacancies.department}</span>
            <select
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              className={inputClass}
            >
              <option value="">{t.vacancies.notSpecified}</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs text-gray-500">{t.vacancies.location}</span>
            <input
              placeholder={lang === "ru" || !form.location ? t.vacancies.locationPlaceholder : form.location}
              value={langValue(translations, lang, "location", form.location)}
              onChange={(e) => setText("location", e.target.value)}
              maxLength={150}
              className={inputClass}
            />
          </label>
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs text-gray-500">{t.vacancies.closesAt}</span>
            <input
              type="date"
              value={form.closesAt}
              onChange={(e) => setForm({ ...form, closesAt: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.isOpen}
              onChange={(e) => setForm({ ...form, isOpen: e.target.checked })}
            />
            {t.vacancies.isOpen}
          </label>
        </div>

        <div>
          <span className="mb-1 block text-xs text-gray-500">{t.vacancies.cover}</span>
          {form.imageUrl ? (
            <div className="flex flex-wrap items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={form.imageUrl}
                alt=""
                className="h-24 w-40 rounded-md border border-gray-200 bg-gray-50 object-contain"
              />
              <button
                type="button"
                disabled={uploading !== null}
                onClick={() => coverInput.current?.click()}
                className="text-sm text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300"
              >
                {uploading === "cover" ? t.common.loading : t.common.replace}
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, imageUrl: "" })}
                className="text-sm text-red-600 hover:underline dark:text-red-400"
              >
                {t.common.remove}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploading !== null}
              onClick={() => coverInput.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              {uploading === "cover" ? t.common.loading : t.vacancies.uploadCover}
            </button>
          )}
          <input
            ref={coverInput}
            type="file"
            accept={IMAGE_TYPES}
            className="hidden"
            onChange={(e) => e.target.files?.[0] && setCover(e.target.files[0])}
          />
          <p className="mt-1 text-xs text-gray-500">{t.common.imageTypes}</p>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-3">
            <span className="text-xs text-gray-500">{t.vacancies.description}</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                disabled={uploading !== null}
                onClick={() => photoInput.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading === "inline" ? t.common.loading : t.common.insertPhoto}
              </button>
              <button
                type="button"
                onClick={() => setPreview((value) => !value)}
                className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300"
              >
                {preview ? t.common.editText : t.common.preview}
              </button>
            </div>
            <input
              ref={photoInput}
              type="file"
              accept={IMAGE_TYPES}
              className="hidden"
              onChange={(e) => e.target.files?.[0] && insertPhoto(e.target.files[0])}
            />
          </div>
          {preview ? (
            <div className="min-h-[12rem] rounded-md border border-gray-200 px-3 py-2">
              {(description.trim() || form.description.trim()) ? (
                <RichText text={description.trim() ? description : form.description} />
              ) : (
                <p className="text-sm italic text-gray-500">{t.common.empty}</p>
              )}
            </div>
          ) : (
            <textarea
              ref={descriptionRef}
              value={description}
              onChange={(e) => setText("description", e.target.value)}
              rows={12}
              minLength={lang === "ru" ? 10 : undefined}
              maxLength={20000}
              placeholder={lang === "ru" ? t.vacancies.descriptionPlaceholder : form.description || t.vacancies.descriptionPlaceholder}
              className={`${inputClass} font-mono text-[13px] leading-relaxed`}
              required={lang === "ru"}
            />
          )}
          <details className="mt-2 text-xs text-gray-600">
            <summary className="cursor-pointer text-gray-700">{t.common.markdownHelpTitle}</summary>
            <pre className="mt-2 whitespace-pre-wrap rounded-md bg-gray-50 p-3 font-mono text-[12px] leading-relaxed text-gray-700">
              {t.common.markdownHelp}
            </pre>
          </details>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isSaving ? t.common.saving : editingId ? t.common.save : t.vacancies.publish}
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
      ) : items.length === 0 ? (
        <p className="text-sm text-gray-500">{t.vacancies.noPostings}</p>
      ) : (
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {items.map((posting) => (
            <div key={posting.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {posting.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={posting.imageUrl}
                    alt=""
                    className="h-8 w-12 shrink-0 rounded border border-gray-200 bg-gray-50 object-cover"
                  />
                ) : (
                  posting.department && <DepartmentIcon department={posting.department} size={32} />
                )}
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-900">
                    {posting.title}
                    <StatusBadge posting={posting} />
                  </p>
                  <p className="text-xs text-gray-500">
                    {[
                      posting.department?.name,
                      posting.location,
                      posting.closesAt
                        ? fill(t.vacancies.until, { date: formatDateShort(posting.closesAt, locale) })
                        : t.vacancies.noDeadline,
                      fill(t.vacancies.publishedOn, { date: formatDateShort(posting.createdAt, locale) }),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <button onClick={() => toggleOpen(posting)} className="text-sm text-gray-700 hover:underline">
                  {posting.isOpen ? t.vacancies.close : t.vacancies.open}
                </button>
                <button
                  onClick={() => startEdit(posting)}
                  className="text-sm text-brand-700 hover:underline dark:text-brand-300"
                >
                  {t.common.edit}
                </button>
                <button
                  onClick={() => handleDelete(posting)}
                  className="text-sm text-red-600 hover:underline dark:text-red-400"
                >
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
