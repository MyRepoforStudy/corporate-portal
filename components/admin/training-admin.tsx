"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ImagePlus, Paperclip } from "lucide-react";
import type { TrainingMaterial, TrainingSection } from "@prisma/client";
import { RichText } from "@/components/about/rich-text";
import { materialIcon } from "@/components/training/material-icon";
import { formatFileSize } from "@/lib/i18n/format";
import { TRAINING_FILE_ACCEPT, TRAINING_FILE_MAX_BYTES, linkHost, materialsCountRu } from "@/lib/training";

type Section = TrainingSection & { materials: TrainingMaterial[] };

const API = "/api/admin/training";
const MAX_MB = Math.round(TRAINING_FILE_MAX_BYTES / (1024 * 1024));
const IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/gif";

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";
const captionClass = "mb-1 block text-xs text-gray-500";
const linkButton = "text-sm text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300";
const dangerButton = "text-sm text-red-600 hover:underline dark:text-red-400";
const primaryButton =
  "rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50";
const cancelButton = "rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100";
const errorClass = "text-sm text-red-600 dark:text-red-400";

const emptySectionForm = { title: "", description: "", order: "0" };
type SectionForm = typeof emptySectionForm;

const emptyMaterialForm = {
  sectionId: "",
  title: "",
  content: "",
  /** The attached file (/uploads/...), "" = none. */
  fileUrl: "",
  fileName: "",
  fileSize: null as number | null,
  linkUrl: "",
  isPublished: true,
  order: "0",
};
type MaterialForm = typeof emptyMaterialForm;

/** Why a request failed, in words for HR. */
async function errorText(res: Response | null): Promise<string> {
  if (!res) return "Нет связи с сервером. Проверьте сеть и попробуйте ещё раз.";
  if (res.status === 413) {
    // A request carries a little more than the file itself, hence the margin.
    return `Сервер не принял файл: он больше, чем разрешает веб-сервер. Администратору: в Nginx нужен client_max_body_size не меньше ${MAX_MB + 5}m.`;
  }
  const body = await res.json().catch(() => null);
  const fieldErrors = body?.details?.fieldErrors as Record<string, string[]> | undefined;
  const formErrors = body?.details?.formErrors as string[] | undefined;
  const first = (fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined) ?? formErrors?.[0];
  return first ?? body?.error ?? "Что-то пошло не так";
}

/** Sends a change; null when it is saved, otherwise the reason it was not. */
async function send(method: "POST" | "PUT" | "DELETE", url: string, body?: unknown): Promise<string | null> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  return res?.ok ? null : errorText(res);
}

type Uploaded = { url: string; name?: string; size?: number };

/** "file" - the file of a material; "image" - a photo inside its text. */
async function upload(field: "file" | "image", file: File): Promise<Uploaded | { error: string }> {
  const body = new FormData();
  body.append(field, file);
  const res = await fetch(`${API}/upload`, { method: "POST", body }).catch(() => null);
  if (!res?.ok) return { error: await errorText(res) };
  return (await res.json()) as Uploaded;
}

function formFromMaterial(material: TrainingMaterial): MaterialForm {
  return {
    sectionId: material.sectionId,
    title: material.title,
    content: material.content ?? "",
    fileUrl: material.fileUrl ?? "",
    fileName: material.fileName ?? "",
    fileSize: material.fileSize,
    linkUrl: material.linkUrl ?? "",
    isPublished: material.isPublished,
    order: String(material.order),
  };
}

function toPayload(form: MaterialForm) {
  return {
    sectionId: form.sectionId,
    title: form.title,
    content: form.content.trim() ? form.content : null,
    fileUrl: form.fileUrl || null,
    fileName: form.fileUrl ? form.fileName || null : null,
    fileSize: form.fileUrl ? form.fileSize : null,
    linkUrl: form.linkUrl.trim() || null,
    isPublished: form.isPublished,
    order: Number(form.order) || 0,
  };
}

/** "Положение.pdf · 2,4 МБ · forms.office.com · текст · порядок 0" */
function materialSummary(material: TrainingMaterial): string {
  const parts: string[] = [];
  if (material.fileName) {
    parts.push(
      material.fileSize !== null ? `${material.fileName} · ${formatFileSize(material.fileSize, "ru")}` : material.fileName
    );
  }
  if (material.linkUrl) parts.push(linkHost(material.linkUrl));
  if (material.content) parts.push("текст");
  parts.push(`порядок ${material.order}`);
  return parts.join(" · ");
}

/** Admin -> Обучение: sections and the materials in them (HR and admin). */
export function TrainingAdmin() {
  const [sections, setSections] = useState<Section[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [sectionForm, setSectionForm] = useState<SectionForm>(emptySectionForm);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);
  const [isSavingSection, setIsSavingSection] = useState(false);

  const [form, setForm] = useState<MaterialForm>(emptyMaterialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [uploading, setUploading] = useState<"file" | "image" | null>(null);
  const [preview, setPreview] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`${API}/sections`).catch(() => null);
    if (res?.ok) {
      setSections(await res.json());
      setLoadError(null);
    } else {
      setLoadError(await errorText(res));
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // A new material goes to the first section until another one is picked; a deleted section does not stay picked.
  useEffect(() => {
    setForm((current) =>
      sections.some((section) => section.id === current.sectionId)
        ? current
        : { ...current, sectionId: sections[0]?.id ?? "" }
    );
  }, [sections]);

  // --- Sections ---

  async function saveSection(event: FormEvent) {
    event.preventDefault();
    setSectionError(null);
    setIsSavingSection(true);
    const payload = {
      title: sectionForm.title,
      description: sectionForm.description.trim() || null,
      order: Number(sectionForm.order) || 0,
    };
    const failure = editingSectionId
      ? await send("PUT", `${API}/sections/${editingSectionId}`, payload)
      : await send("POST", `${API}/sections`, payload);
    setIsSavingSection(false);
    if (failure) {
      setSectionError(failure);
      return;
    }
    setSectionForm(emptySectionForm);
    setEditingSectionId(null);
    await load();
  }

  function editSection(section: Section) {
    setEditingSectionId(section.id);
    setSectionError(null);
    setSectionForm({ title: section.title, description: section.description ?? "", order: String(section.order) });
  }

  function cancelSection() {
    setEditingSectionId(null);
    setSectionError(null);
    setSectionForm(emptySectionForm);
  }

  async function deleteSection(section: Section) {
    setSectionError(null);
    if (section.materials.length > 0) {
      setSectionError(
        `Раздел «${section.title}» не пуст (${materialsCountRu(section.materials.length)}): сначала удалите материалы или перенесите в другой раздел.`
      );
      return;
    }
    if (!confirm(`Удалить раздел «${section.title}»?`)) return;
    const failure = await send("DELETE", `${API}/sections/${section.id}`);
    if (failure) setSectionError(failure);
    if (editingSectionId === section.id) cancelSection();
    await load();
  }

  // --- Materials ---

  async function saveMaterial(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.content.trim() && !form.fileUrl && !form.linkUrl.trim()) {
      setError("Добавьте текст, файл или ссылку");
      return;
    }
    setIsSaving(true);
    const payload = toPayload(form);
    const failure = editingId
      ? await send("PUT", `${API}/materials/${editingId}`, payload)
      : await send("POST", `${API}/materials`, payload);
    setIsSaving(false);
    if (failure) {
      setError(failure);
      return;
    }
    // The next material most likely goes to the same section.
    setForm({ ...emptyMaterialForm, sectionId: form.sectionId });
    setEditingId(null);
    setPreview(false);
    await load();
  }

  async function attachFile(file: File) {
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
    if (file.size > TRAINING_FILE_MAX_BYTES) {
      setError(`Файл больше ${MAX_MB} МБ. Уменьшите его или выложите в общее хранилище и добавьте ссылку.`);
      return;
    }
    setUploading("file");
    const result = await upload("file", file);
    setUploading(null);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setForm((current) => ({
      ...current,
      fileUrl: result.url,
      fileName: result.name ?? file.name,
      fileSize: result.size ?? file.size,
    }));
  }

  /** Uploads a photo and puts ![](address) on a line of its own at the cursor (at the end while previewing). */
  async function insertPhoto(file: File) {
    setError(null);
    setUploading("image");
    const result = await upload("image", file);
    setUploading(null);
    if (photoInput.current) photoInput.current.value = "";
    if ("error" in result) {
      setError(result.error);
      return;
    }
    const area = preview ? null : contentRef.current;
    setForm((current) => {
      const text = current.content;
      const before = text.slice(0, area ? area.selectionStart : text.length).replace(/\s+$/, "");
      const after = text.slice(area ? area.selectionEnd : text.length).replace(/^\s+/, "");
      return { ...current, content: `${before}${before ? "\n\n" : ""}![](${result.url})${after ? "\n\n" : ""}${after}` };
    });
  }

  function editMaterial(material: TrainingMaterial) {
    setEditingId(material.id);
    setError(null);
    setPreview(false);
    setForm(formFromMaterial(material));
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelMaterial() {
    setEditingId(null);
    setError(null);
    setPreview(false);
    setForm((current) => ({ ...emptyMaterialForm, sectionId: current.sectionId }));
  }

  async function togglePublished(material: TrainingMaterial) {
    setListError(null);
    const isPublished = !material.isPublished;
    const failure = await send(
      "PUT",
      `${API}/materials/${material.id}`,
      toPayload({ ...formFromMaterial(material), isPublished })
    );
    if (failure) {
      setListError(failure);
      return;
    }
    // The form may hold the same material: saving it later must not undo this.
    if (editingId === material.id) setForm((current) => ({ ...current, isPublished }));
    await load();
  }

  async function deleteMaterial(material: TrainingMaterial) {
    setListError(null);
    const fileNote = material.fileName ? ` Файл «${material.fileName}» будет удалён с сервера.` : "";
    if (!confirm(`Удалить материал «${material.title}»?${fileNote}`)) return;
    const failure = await send("DELETE", `${API}/materials/${material.id}`);
    if (failure) setListError(failure);
    if (editingId === material.id) cancelMaterial();
    await load();
  }

  const materialsTotal = sections.reduce((sum, section) => sum + section.materials.length, 0);
  const FileIcon = materialIcon({ fileName: form.fileName || null, linkUrl: null });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold text-gray-900">Обучение</h1>
          <p className="text-sm text-gray-500">
            Материалы для обучения сотрудников: тексты, документы, ссылки на видео и тесты. Их видят все сотрудники в
            разделе «Обучение»; черновики видны только здесь.
          </p>
        </div>
        <Link href="/training" className="shrink-0 text-sm text-brand-700 hover:underline dark:text-brand-300">
          Как видят сотрудники →
        </Link>
      </div>

      {loadError && <p className={errorClass}>{loadError}</p>}

      <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Разделы</h2>
          <p className="text-xs text-gray-500">
            Темы или курсы, по которым сгруппированы материалы. Раздел без опубликованных материалов сотрудникам не
            показывается.
          </p>
        </div>

        <form
          onSubmit={saveSection}
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_5.5rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_5.5rem_auto] lg:items-end"
        >
          <label className="block">
            <span className={captionClass}>{editingSectionId ? "Название раздела (изменение)" : "Название раздела"}</span>
            <input
              value={sectionForm.title}
              onChange={(e) => setSectionForm({ ...sectionForm, title: e.target.value })}
              minLength={2}
              maxLength={150}
              className={inputClass}
              required
            />
          </label>
          <label className="block">
            <span className={captionClass}>Описание (необязательно)</span>
            <input
              value={sectionForm.description}
              onChange={(e) => setSectionForm({ ...sectionForm, description: e.target.value })}
              maxLength={500}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={captionClass}>Порядок</span>
            <input
              type="number"
              min={0}
              max={1000}
              value={sectionForm.order}
              onChange={(e) => setSectionForm({ ...sectionForm, order: e.target.value })}
              className={inputClass}
            />
          </label>
          <div className="flex gap-2 sm:col-span-3 lg:col-span-1">
            <button type="submit" disabled={isSavingSection} className={`${primaryButton} whitespace-nowrap`}>
              {isSavingSection ? "Сохранение..." : editingSectionId ? "Сохранить" : "Добавить раздел"}
            </button>
            {editingSectionId && (
              <button type="button" onClick={cancelSection} className={cancelButton}>
                Отмена
              </button>
            )}
          </div>
        </form>

        {sectionError && <p className={errorClass}>{sectionError}</p>}

        {isLoading ? (
          <p className="text-sm text-gray-500">Загрузка...</p>
        ) : sections.length === 0 ? (
          <p className="text-sm text-gray-500">Разделов пока нет. Начните с раздела, затем добавьте в него материалы.</p>
        ) : (
          <div className="divide-y divide-gray-100 rounded-md border border-gray-200">
            {sections.map((section) => {
              const drafts = section.materials.filter((material) => !material.isPublished).length;
              return (
                <div
                  key={section.id}
                  className={`flex items-center justify-between gap-3 px-3 py-2 ${
                    editingSectionId === section.id ? "bg-brand-50/60 dark:bg-brand-950/30" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">{section.title}</p>
                    <p className="text-xs text-gray-500">
                      {materialsCountRu(section.materials.length)}
                      {drafts > 0 && `, из них черновиков: ${drafts}`} · порядок {section.order}
                      {section.description && ` · ${section.description}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <button type="button" onClick={() => editSection(section)} className={linkButton}>
                      Изменить
                    </button>
                    <button type="button" onClick={() => deleteSection(section)} className={dangerButton}>
                      Удалить
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <form
        ref={formRef}
        onSubmit={saveMaterial}
        className="scroll-mt-6 space-y-3 rounded-lg border border-gray-200 bg-white p-4"
      >
        <h2 className="text-sm font-semibold text-gray-900">{editingId ? "Изменить материал" : "Новый материал"}</h2>

        {isLoading ? (
          <p className="text-sm text-gray-500">Загрузка...</p>
        ) : sections.length === 0 ? (
          <p className="text-sm text-gray-500">Сначала добавьте раздел.</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_5.5rem]">
              <label className="block">
                <span className={captionClass}>Раздел</span>
                <select
                  value={form.sectionId}
                  onChange={(e) => setForm({ ...form, sectionId: e.target.value })}
                  className={inputClass}
                  required
                >
                  {sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={captionClass}>Порядок</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={form.order}
                  onChange={(e) => setForm({ ...form, order: e.target.value })}
                  className={inputClass}
                />
              </label>
            </div>

            <label className="block">
              <span className={captionClass}>Название</span>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                minLength={2}
                maxLength={200}
                className={inputClass}
                required
              />
            </label>

            <div>
              <div className="mb-1 flex items-center justify-between gap-3">
                <span className="text-xs text-gray-500">Текст (необязательно): что изучить, порядок действий, пояснения</span>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    disabled={uploading !== null}
                    onClick={() => photoInput.current?.click()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300"
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploading === "image" ? "Загрузка..." : "Вставить фото"}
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
                <div className="min-h-[10rem] rounded-md border border-gray-200 px-3 py-2">
                  {form.content.trim() ? (
                    <RichText text={form.content} />
                  ) : (
                    <p className="text-sm italic text-gray-500">Пусто</p>
                  )}
                </div>
              ) : (
                <textarea
                  ref={contentRef}
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  rows={8}
                  maxLength={50000}
                  className={`${inputClass} font-mono text-[13px] leading-relaxed`}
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
![подпись](/uploads/...)   фото: кнопка «Вставить фото» делает это сама.`}</pre>
              </details>
            </div>

            <div>
              <span className={captionClass}>Файл (необязательно)</span>
              {form.fileUrl ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-sm text-gray-700">
                    <FileIcon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                    <span className="truncate" title={form.fileName}>
                      {form.fileName}
                    </span>
                    {form.fileSize !== null && (
                      <span className="shrink-0 text-xs text-gray-500">{formatFileSize(form.fileSize, "ru")}</span>
                    )}
                  </span>
                  <a href={form.fileUrl} target="_blank" rel="noopener" className={linkButton}>
                    Открыть
                  </a>
                  <button
                    type="button"
                    disabled={uploading !== null}
                    onClick={() => fileInput.current?.click()}
                    className={linkButton}
                  >
                    {uploading === "file" ? "Загрузка..." : "Заменить"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, fileUrl: "", fileName: "", fileSize: null })}
                    className={dangerButton}
                  >
                    Убрать
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploading !== null}
                  onClick={() => fileInput.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                  {uploading === "file" ? "Загрузка..." : "Прикрепить файл"}
                </button>
              )}
              <input
                ref={fileInput}
                type="file"
                accept={TRAINING_FILE_ACCEPT}
                className="hidden"
                onChange={(e) => e.target.files?.[0] && attachFile(e.target.files[0])}
              />
              <p className="mt-1 text-xs text-gray-500">
                PDF, Word, Excel или PowerPoint, до {MAX_MB} МБ. PDF сотрудники откроют прямо в браузере, остальные
                файлы скачают. Видео загрузите в общее хранилище и добавьте ссылкой.
              </p>
            </div>

            <label className="block">
              <span className={captionClass}>Ссылка (необязательно): видеозапись, онлайн-курс, тест</span>
              <input
                type="url"
                inputMode="url"
                placeholder="https://"
                pattern="https?://.+"
                title="Ссылка должна начинаться с http:// или https://"
                value={form.linkUrl}
                onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
                maxLength={2000}
                className={inputClass}
              />
            </label>

            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              />
              Опубликован — виден сотрудникам (без галочки — черновик)
            </label>

            {error && <p className={errorClass}>{error}</p>}

            <div className="flex gap-2">
              <button type="submit" disabled={isSaving || uploading !== null} className={primaryButton}>
                {isSaving ? "Сохранение..." : editingId ? "Сохранить" : "Добавить материал"}
              </button>
              {editingId && (
                <button type="button" onClick={cancelMaterial} className={cancelButton}>
                  Отмена
                </button>
              )}
            </div>
          </>
        )}
      </form>

      {sections.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-900">Материалы: {materialsTotal}</h2>
          {listError && <p className={errorClass}>{listError}</p>}
          {sections.map((section) => (
            <div key={section.id} className="overflow-hidden rounded-lg border border-gray-200 bg-white">
              <p className="border-b border-gray-100 bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-gray-500">
                {section.title}
              </p>
              {section.materials.length === 0 ? (
                <p className="px-4 py-3 text-sm text-gray-500">Пока пусто</p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {section.materials.map((material) => {
                    const Icon = materialIcon(material);
                    return (
                      <div
                        key={material.id}
                        className={`flex items-start justify-between gap-3 px-4 py-2.5 ${
                          editingId === material.id ? "bg-brand-50/60 dark:bg-brand-950/30" : ""
                        }`}
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-900">
                              {material.title}
                              {!material.isPublished && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                                  Черновик
                                </span>
                              )}
                            </p>
                            <p className="break-words text-xs text-gray-500">{materialSummary(material)}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <button type="button" onClick={() => togglePublished(material)} className={linkButton}>
                            {material.isPublished ? "В черновик" : "Опубликовать"}
                          </button>
                          <button type="button" onClick={() => editMaterial(material)} className={linkButton}>
                            Изменить
                          </button>
                          <button type="button" onClick={() => deleteMaterial(material)} className={dangerButton}>
                            Удалить
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
