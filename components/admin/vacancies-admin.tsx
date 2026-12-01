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

const IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/gif";

/** Uploads a photo for a vacancy; returns its address, or the reason it was refused. */
async function uploadPhoto(file: File): Promise<{ url: string } | { error: string }> {
  const body = new FormData();
  body.append("image", file);
  const res = await fetch("/api/admin/vacancies/upload", { method: "POST", body }).catch(() => null);
  if (!res || !res.ok) {
    return { error: (res && (await res.json().catch(() => null))?.error) || "Не удалось загрузить фото" };
  }
  return { url: (await res.json()).url as string };
}

/** A deadline is stored as 00:00 UTC of its day: "2026-12-01T00:00:00.000Z" -> "2026-12-01". */
const dayInput = (value: Date | string | null) => (value ? new Date(value).toISOString().slice(0, 10) : "");

function dayText(value: Date | string): string {
  const [year, month, day] = dayInput(value).split("-");
  return `${day}.${month}.${year}`;
}

function toPayload(form: Form) {
  return {
    title: form.title,
    departmentId: form.departmentId || null,
    location: form.location || null,
    description: form.description,
    closesAt: form.closesAt || null,
    imageUrl: form.imageUrl || null,
    isOpen: form.isOpen,
  };
}

async function errorText(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  const fieldErrors = body?.details?.fieldErrors as Record<string, string[]> | undefined;
  const first = fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined;
  return first ?? body?.error ?? "Что-то пошло не так";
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
      setError(await errorText(res));
      return;
    }
    const next = (await res.json()) as VacancySettings;
    setSaved(next.hrEmail ?? "");
    setEmail(next.hrEmail ?? "");
    showToast(next.hrEmail ? "Почта HR сохранена" : "Почта HR убрана: отклики не принимаются", "success");
  }

  async function sendTest() {
    setError(null);
    setIsTesting(true);
    const res = await fetch("/api/admin/vacancies/test-email", { method: "POST" });
    setIsTesting(false);
    if (!res.ok) {
      setError(await errorText(res));
      return;
    }
    showToast(`Тестовое письмо отправлено на ${saved}`, "success");
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex items-center gap-2">
        <Mail className="h-4 w-4 text-brand-600" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-gray-900">Почта HR для резюме</h2>
      </div>
      <p className="text-xs text-gray-500">
        Сюда приходят отклики: данные сотрудника, сопроводительное письмо и резюме вложением. «Ответить» в письме
        отвечает сотруднику. Портал сами отклики не хранит — ни в базе, ни в журнале. Смена адреса пишется в журнал.
      </p>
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
          {isSaving ? "Сохранение..." : "Сохранить"}
        </button>
        <button
          type="button"
          onClick={sendTest}
          disabled={isTesting || !saved || !mailServer || dirty}
          title={dirty ? "Сначала сохраните адрес" : undefined}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {isTesting ? "Отправка..." : "Отправить тестовое письмо"}
        </button>
      </div>

      <div className="space-y-1 text-sm">
        {mailServer ? (
          <p className="flex items-center gap-2 text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Почтовый сервер настроен: {mailServer}
            {mailSender ? `, отправитель ${mailSender}` : ""}
          </p>
        ) : (
          <p className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Почтовый сервер не настроен — письма не уходят. Нужны переменные SMTP_HOST, SMTP_PORT, SMTP_USER,
              SMTP_PASSWORD, SMTP_FROM в .env сервера (см. docs/vacancies.md).
            </span>
          </p>
        )}
        {mailServer && !mailSender && (
          <p className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Не задан SMTP_FROM: без адреса отправителя почтовый сервер может не принять письмо.</span>
          </p>
        )}
        {accepting ? (
          <p className="flex items-center gap-2 text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Отклики принимаются и уходят на {saved}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Отклики не принимаются: кнопка «Откликнуться» у сотрудников неактивна
            {!saved ? " (не указана почта HR)" : ""}.
          </p>
        )}
      </div>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
}

function StatusBadge({ posting }: { posting: Posting }) {
  if (!posting.isOpen) {
    return <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">Закрыта</span>;
  }
  if (!isPostingOpen(posting)) {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
        Срок истёк
      </span>
    );
  }
  return (
    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800 dark:bg-green-900/50 dark:text-green-200">
      Открыта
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
  const { items, isLoading, create, update, remove } = useCrudList<Posting>("/api/admin/vacancies");
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [form, setForm] = useState<Form>(emptyForm);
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSaving(true);
    const payload = toPayload(form);
    const result = editingId ? await update(editingId, payload) : await create(payload);
    setIsSaving(false);
    if (result) {
      setError(result);
      return;
    }
    setForm(emptyForm);
    setEditingId(null);
    setPreview(false);
  }

  async function setCover(file: File) {
    setError(null);
    setUploading("cover");
    const result = await uploadPhoto(file);
    setUploading(null);
    if (coverInput.current) coverInput.current.value = "";
    if ("error" in result) setError(result.error);
    else setForm((current) => ({ ...current, imageUrl: result.url }));
  }

  /** Uploads a photo and puts ![](address) on a line of its own at the cursor (at the end while previewing). */
  async function insertPhoto(file: File) {
    setError(null);
    setUploading("inline");
    const result = await uploadPhoto(file);
    setUploading(null);
    if (photoInput.current) photoInput.current.value = "";
    if ("error" in result) {
      setError(result.error);
      return;
    }
    const area = preview ? null : descriptionRef.current;
    setForm((current) => {
      const text = current.description;
      const before = text.slice(0, area ? area.selectionStart : text.length).replace(/\s+$/, "");
      const after = text.slice(area ? area.selectionEnd : text.length).replace(/^\s+/, "");
      return { ...current, description: `${before}${before ? "\n\n" : ""}![](${result.url})${after ? "\n\n" : ""}${after}` };
    });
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setError(null);
    setPreview(false);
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
    if (!confirm(`Удалить вакансию «${posting.title}»?`)) return;
    const result = await remove(posting.id);
    if (result) setError(result);
    if (editingId === posting.id) cancelEdit();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Внутренние вакансии</h1>
        <p className="text-sm text-gray-500">
          Открытые вакансии видят все сотрудники на странице «Вакансии» и могут отправить резюме. Кто и куда
          откликнулся, на портале не видно никому — резюме уходят только на почту HR.
        </p>
      </div>

      <MailSettings initial={initialSettings} mailServer={mailServer} mailSender={mailSender} />

      <VacancyInfoAdmin initial={info.initial} saved={info.saved} previewTitle={info.previewTitle} />

      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-gray-900">{editingId ? "Изменить вакансию" : "Новая вакансия"}</h2>
        <input
          placeholder="Название должности"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          minLength={3}
          maxLength={150}
          className={inputClass}
          required
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs text-gray-500">Подразделение</span>
            <select
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              className={inputClass}
            >
              <option value="">Не указано</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs text-gray-500">Место работы (необязательно)</span>
            <input
              placeholder="Например: головной офис, Алматы"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              maxLength={150}
              className={inputClass}
            />
          </label>
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs text-gray-500">Приём резюме до (включительно; пусто — без срока)</span>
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
            Открыта — видна сотрудникам
          </label>
        </div>

        <div>
          <span className="mb-1 block text-xs text-gray-500">
            Обложка (необязательно): картинка сверху вакансии; вертикальная или широкая показывается целиком
          </span>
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
                {uploading === "cover" ? "Загрузка..." : "Заменить"}
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, imageUrl: "" })}
                className="text-sm text-red-600 hover:underline dark:text-red-400"
              >
                Убрать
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
              {uploading === "cover" ? "Загрузка..." : "Загрузить обложку"}
            </button>
          )}
          <input
            ref={coverInput}
            type="file"
            accept={IMAGE_TYPES}
            className="hidden"
            onChange={(e) => e.target.files?.[0] && setCover(e.target.files[0])}
          />
          <p className="mt-1 text-xs text-gray-500">PNG, JPEG, WEBP или GIF, до 5 МБ.</p>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-3">
            <span className="text-xs text-gray-500">Описание: обязанности, требования, условия</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                disabled={uploading !== null}
                onClick={() => photoInput.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading === "inline" ? "Загрузка..." : "Вставить фото"}
              </button>
              <button
                type="button"
                onClick={() => setPreview((value) => !value)}
                className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300"
              >
                {preview ? "Редактировать" : "Предпросмотр"}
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
              {form.description.trim() ? (
                <RichText text={form.description} />
              ) : (
                <p className="text-sm italic text-gray-500">Пусто</p>
              )}
            </div>
          ) : (
            <textarea
              ref={descriptionRef}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={12}
              minLength={10}
              maxLength={20000}
              placeholder={"## Обязанности\n- ...\n\n## Требования\n- ...\n\n## Условия\n- ..."}
              className={`${inputClass} font-mono text-[13px] leading-relaxed`}
              required
            />
          )}
          <details className="mt-2 text-xs text-gray-600">
            <summary className="cursor-pointer text-gray-700">Как оформлять текст</summary>
            <pre className="mt-2 whitespace-pre-wrap rounded-md bg-gray-50 p-3 font-mono text-[12px] leading-relaxed text-gray-700">{`Абзацы разделяются пустой строкой.
## Подзаголовок
- пункт списка
1. пункт нумерованного списка
> важное замечание (выноска)
**жирный текст**   [ссылка](https://example.com)
![подпись](/uploads/...)   фото: кнопка «Вставить фото» делает это сама.
Фото в начале текста встаёт справа от текста; несколько фото в одной строке — в ряд.`}</pre>
          </details>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isSaving ? "Сохранение..." : editingId ? "Сохранить" : "Опубликовать вакансию"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
            >
              Отмена
            </button>
          )}
        </div>
      </form>

      {isLoading ? (
        <p className="text-sm text-gray-500">Загрузка...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-gray-500">Вакансий пока нет.</p>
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
                      posting.closesAt ? `до ${dayText(posting.closesAt)}` : "без срока",
                      `опубликована ${new Date(posting.createdAt).toLocaleDateString("ru-RU")}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <button
                  onClick={() => toggleOpen(posting)}
                  className="text-sm text-gray-700 hover:underline"
                >
                  {posting.isOpen ? "Закрыть" : "Открыть"}
                </button>
                <button
                  onClick={() => startEdit(posting)}
                  className="text-sm text-brand-700 hover:underline dark:text-brand-300"
                >
                  Изменить
                </button>
                <button
                  onClick={() => handleDelete(posting)}
                  className="text-sm text-red-600 hover:underline dark:text-red-400"
                >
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
