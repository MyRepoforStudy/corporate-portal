"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ImagePlus, Paperclip } from "lucide-react";
import type { TrainingMaterial, TrainingSection } from "@prisma/client";
import { RichText } from "@/components/about/rich-text";
import { materialIcon } from "@/components/training/material-icon";
import { fill, formatCount, formatFileSize } from "@/lib/i18n/format";
import { langValue, readTranslations, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import type { Locale } from "@/lib/i18n";
import type { AdminDictionary } from "@/lib/i18n/admin";
import { useAdminI18n } from "@/components/admin/admin-i18n";
import { LangTabs } from "@/components/admin/lang-tabs";
import { TRAINING_FILE_ACCEPT, TRAINING_FILE_MAX_BYTES, linkHost } from "@/lib/training";

type Section = TrainingSection & { materials: TrainingMaterial[] };

const API = "/api/admin/training";
const MAX_MB = Math.round(TRAINING_FILE_MAX_BYTES / (1024 * 1024));
const IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/gif";
const SECTION_FIELDS = ["title", "description"] as const;
const MATERIAL_FIELDS = ["title", "content"] as const;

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
async function errorText(res: Response | null, t: AdminDictionary): Promise<string> {
  if (!res) return t.common.networkError;
  if (res.status === 413) {
    // A request carries a little more than the file itself, hence the margin.
    return fill(t.training.rejectedBySize, { mb: MAX_MB + 5 });
  }
  const body = await res.json().catch(() => null);
  const fieldErrors = body?.details?.fieldErrors as Record<string, string[]> | undefined;
  const formErrors = body?.details?.formErrors as string[] | undefined;
  const first = (fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined) ?? formErrors?.[0];
  return first ?? body?.error ?? t.common.somethingWrong;
}

type Uploaded = { url: string; name?: string; size?: number };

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

/** What the API gets; without `translations` (a quick "publish" from the list) the stored ones stay as they are. */
function toPayload(form: MaterialForm, translations?: Translations) {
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
    ...(translations ? { translations } : {}),
  };
}

/** "Положение.pdf · 2,4 МБ · forms.office.com · текст · порядок 0" */
function materialSummary(material: TrainingMaterial, t: AdminDictionary, locale: Locale): string {
  const parts: string[] = [];
  if (material.fileName) {
    parts.push(
      material.fileSize !== null
        ? `${material.fileName} · ${formatFileSize(material.fileSize, locale)}`
        : material.fileName
    );
  }
  if (material.linkUrl) parts.push(linkHost(material.linkUrl));
  if (material.content) parts.push(t.training.textMark);
  parts.push(fill(t.training.orderN, { n: material.order }));
  return parts.join(" · ");
}

/** Admin -> Обучение: sections and the materials in them (HR and admin). */
export function TrainingAdmin() {
  const { t, locale } = useAdminI18n();
  const [sections, setSections] = useState<Section[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [sectionForm, setSectionForm] = useState<SectionForm>(emptySectionForm);
  const [sectionTranslations, setSectionTranslations] = useState<Translations>({});
  const [sectionLang, setSectionLang] = useState<EditLang>("ru");
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);
  const [isSavingSection, setIsSavingSection] = useState(false);

  const [form, setForm] = useState<MaterialForm>(emptyMaterialForm);
  const [translations, setTranslations] = useState<Translations>({});
  const [lang, setLang] = useState<EditLang>("ru");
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

  /** Sends a change; null when it is saved, otherwise the reason it was not. */
  async function send(method: "POST" | "PUT" | "DELETE", url: string, body?: unknown): Promise<string | null> {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => null);
    return res?.ok ? null : errorText(res, t);
  }

  /** "file" - the file of a material; "image" - a photo inside its text. */
  async function upload(field: "file" | "image", file: File): Promise<Uploaded | { error: string }> {
    const body = new FormData();
    body.append(field, file);
    const res = await fetch(`${API}/upload`, { method: "POST", body }).catch(() => null);
    if (!res?.ok) return { error: await errorText(res, t) };
    return (await res.json()) as Uploaded;
  }

  const load = useCallback(async () => {
    const res = await fetch(`${API}/sections`).catch(() => null);
    if (res?.ok) {
      setSections(await res.json());
      setLoadError(null);
    } else {
      setLoadError(await errorText(res, t));
    }
    setIsLoading(false);
  }, [t]);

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

  function setSectionText(field: (typeof SECTION_FIELDS)[number], text: string) {
    if (sectionLang === "ru") setSectionForm({ ...sectionForm, [field]: text });
    else setSectionTranslations(withTranslation(sectionTranslations, sectionLang, field, text));
  }

  async function saveSection(event: FormEvent) {
    event.preventDefault();
    setSectionError(null);
    if (sectionForm.title.trim().length < 2) {
      setSectionLang("ru");
      return;
    }
    setIsSavingSection(true);
    const payload = {
      title: sectionForm.title,
      description: sectionForm.description.trim() || null,
      order: Number(sectionForm.order) || 0,
      translations: sectionTranslations,
    };
    const failure = editingSectionId
      ? await send("PUT", `${API}/sections/${editingSectionId}`, payload)
      : await send("POST", `${API}/sections`, payload);
    setIsSavingSection(false);
    if (failure) {
      setSectionError(failure);
      return;
    }
    cancelSection();
    await load();
  }

  function editSection(section: Section) {
    setEditingSectionId(section.id);
    setSectionError(null);
    setSectionForm({ title: section.title, description: section.description ?? "", order: String(section.order) });
    setSectionTranslations(readTranslations(section.translations));
    setSectionLang("ru");
  }

  function cancelSection() {
    setEditingSectionId(null);
    setSectionError(null);
    setSectionForm(emptySectionForm);
    setSectionTranslations({});
    setSectionLang("ru");
  }

  async function deleteSection(section: Section) {
    setSectionError(null);
    if (section.materials.length > 0) {
      setSectionError(
        fill(t.training.sectionNotEmpty, {
          title: section.title,
          count: formatCount(section.materials.length, t.training.materialsForms, locale),
        })
      );
      return;
    }
    if (!confirm(fill(t.training.confirmDeleteSection, { title: section.title }))) return;
    const failure = await send("DELETE", `${API}/sections/${section.id}`);
    if (failure) setSectionError(failure);
    if (editingSectionId === section.id) cancelSection();
    await load();
  }

  // --- Materials ---

  function setMaterialText(field: (typeof MATERIAL_FIELDS)[number], text: string) {
    if (lang === "ru") setForm({ ...form, [field]: text });
    else setTranslations(withTranslation(translations, lang, field, text));
  }

  async function saveMaterial(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.title.trim().length < 2) {
      setLang("ru");
      return;
    }
    if (!form.content.trim() && !form.fileUrl && !form.linkUrl.trim()) {
      setLang("ru");
      setError(t.training.needContent);
      return;
    }
    setIsSaving(true);
    const payload = toPayload(form, translations);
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
    setTranslations({});
    setLang("ru");
    setEditingId(null);
    setPreview(false);
    await load();
  }

  async function attachFile(file: File) {
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
    if (file.size > TRAINING_FILE_MAX_BYTES) {
      setError(fill(t.training.fileTooBig, { mb: MAX_MB }));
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

  /**
   * Uploads a photo and puts ![](address) on a line of its own at the cursor (at the end while previewing), in the
   * text of the language being edited.
   */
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
    const text = langValue(translations, lang, "content", form.content);
    const before = text.slice(0, area ? area.selectionStart : text.length).replace(/\s+$/, "");
    const after = text.slice(area ? area.selectionEnd : text.length).replace(/^\s+/, "");
    setMaterialText("content", `${before}${before ? "\n\n" : ""}![](${result.url})${after ? "\n\n" : ""}${after}`);
  }

  function editMaterial(material: TrainingMaterial) {
    setEditingId(material.id);
    setError(null);
    setPreview(false);
    setForm(formFromMaterial(material));
    setTranslations(readTranslations(material.translations));
    setLang("ru");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelMaterial() {
    setEditingId(null);
    setError(null);
    setPreview(false);
    setForm((current) => ({ ...emptyMaterialForm, sectionId: current.sectionId }));
    setTranslations({});
    setLang("ru");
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
    const fileNote = material.fileName ? fill(t.training.fileWillBeDeleted, { name: material.fileName }) : "";
    if (!confirm(`${fill(t.training.confirmDeleteMaterial, { title: material.title })}${fileNote}`)) return;
    const failure = await send("DELETE", `${API}/materials/${material.id}`);
    if (failure) setListError(failure);
    if (editingId === material.id) cancelMaterial();
    await load();
  }

  const materialsTotal = sections.reduce((sum, section) => sum + section.materials.length, 0);
  const FileIcon = materialIcon({ fileName: form.fileName || null, linkUrl: null });
  const content = langValue(translations, lang, "content", form.content);
  // The preview of a language without its own text shows the Russian one, as the employees would see it.
  const previewText = content.trim() ? content : form.content;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold text-gray-900">{t.training.title}</h1>
          <p className="text-sm text-gray-500">{t.training.subtitle}</p>
        </div>
        <Link href="/training" className="shrink-0 text-sm text-brand-700 hover:underline dark:text-brand-300">
          {t.training.asEmployees}
        </Link>
      </div>

      {loadError && <p className={errorClass}>{loadError}</p>}

      <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">{t.training.sections}</h2>
          <p className="text-xs text-gray-500">{t.training.sectionsHint}</p>
        </div>

        <LangTabs
          value={sectionLang}
          onChange={setSectionLang}
          translations={sectionTranslations}
          fields={SECTION_FIELDS}
        />

        <form
          onSubmit={saveSection}
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_5.5rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_5.5rem_auto] lg:items-end"
        >
          <label className="block">
            <span className={captionClass}>
              {editingSectionId ? t.training.sectionTitleEditing : t.training.sectionTitle}
            </span>
            <input
              value={langValue(sectionTranslations, sectionLang, "title", sectionForm.title)}
              onChange={(e) => setSectionText("title", e.target.value)}
              placeholder={sectionLang === "ru" ? undefined : sectionForm.title}
              minLength={sectionLang === "ru" ? 2 : undefined}
              maxLength={150}
              className={inputClass}
              required={sectionLang === "ru"}
            />
          </label>
          <label className="block">
            <span className={captionClass}>{t.training.sectionDescription}</span>
            <input
              value={langValue(sectionTranslations, sectionLang, "description", sectionForm.description)}
              onChange={(e) => setSectionText("description", e.target.value)}
              placeholder={sectionLang === "ru" ? undefined : sectionForm.description}
              maxLength={500}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={captionClass}>{t.common.order}</span>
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
              {isSavingSection ? t.common.saving : editingSectionId ? t.common.save : t.training.addSection}
            </button>
            {editingSectionId && (
              <button type="button" onClick={cancelSection} className={cancelButton}>
                {t.common.cancel}
              </button>
            )}
          </div>
        </form>

        {sectionError && <p className={errorClass}>{sectionError}</p>}

        {isLoading ? (
          <p className="text-sm text-gray-500">{t.common.loading}</p>
        ) : sections.length === 0 ? (
          <p className="text-sm text-gray-500">{t.training.noSections}</p>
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
                      {formatCount(section.materials.length, t.training.materialsForms, locale)}
                      {drafts > 0 && fill(t.training.draftsCount, { n: drafts })} ·{" "}
                      {fill(t.training.orderN, { n: section.order })}
                      {section.description && ` · ${section.description}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <button type="button" onClick={() => editSection(section)} className={linkButton}>
                      {t.common.edit}
                    </button>
                    <button type="button" onClick={() => deleteSection(section)} className={dangerButton}>
                      {t.common.delete}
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
        <h2 className="text-sm font-semibold text-gray-900">
          {editingId ? t.training.editMaterial : t.training.newMaterial}
        </h2>

        {isLoading ? (
          <p className="text-sm text-gray-500">{t.common.loading}</p>
        ) : sections.length === 0 ? (
          <p className="text-sm text-gray-500">{t.training.addSectionFirst}</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_5.5rem]">
              <label className="block">
                <span className={captionClass}>{t.training.section}</span>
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
                <span className={captionClass}>{t.common.order}</span>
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

            <LangTabs value={lang} onChange={setLang} translations={translations} fields={MATERIAL_FIELDS} />

            <label className="block">
              <span className={captionClass}>{t.training.materialTitle}</span>
              <input
                value={langValue(translations, lang, "title", form.title)}
                onChange={(e) => setMaterialText("title", e.target.value)}
                placeholder={lang === "ru" ? undefined : form.title}
                minLength={lang === "ru" ? 2 : undefined}
                maxLength={200}
                className={inputClass}
                required={lang === "ru"}
              />
            </label>

            <div>
              <div className="mb-1 flex items-center justify-between gap-3">
                <span className="text-xs text-gray-500">{t.training.content}</span>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    disabled={uploading !== null}
                    onClick={() => photoInput.current?.click()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300"
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploading === "image" ? t.common.loading : t.common.insertPhoto}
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
                <div className="min-h-[10rem] rounded-md border border-gray-200 px-3 py-2">
                  {previewText.trim() ? (
                    <RichText text={previewText} />
                  ) : (
                    <p className="text-sm italic text-gray-500">{t.common.empty}</p>
                  )}
                </div>
              ) : (
                <textarea
                  ref={contentRef}
                  value={content}
                  onChange={(e) => setMaterialText("content", e.target.value)}
                  rows={8}
                  maxLength={50000}
                  className={`${inputClass} font-mono text-[13px] leading-relaxed`}
                />
              )}
              <details className="mt-2 text-xs text-gray-600">
                <summary className="cursor-pointer text-gray-700">{t.common.markdownHelpTitle}</summary>
                <pre className="mt-2 whitespace-pre-wrap rounded-md bg-gray-50 p-3 font-mono text-[12px] leading-relaxed text-gray-700">
                  {t.common.markdownHelp}
                </pre>
              </details>
            </div>

            <div>
              <span className={captionClass}>{t.training.file}</span>
              {form.fileUrl ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-sm text-gray-700">
                    <FileIcon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                    <span className="truncate" title={form.fileName}>
                      {form.fileName}
                    </span>
                    {form.fileSize !== null && (
                      <span className="shrink-0 text-xs text-gray-500">{formatFileSize(form.fileSize, locale)}</span>
                    )}
                  </span>
                  <a href={form.fileUrl} target="_blank" rel="noopener" className={linkButton}>
                    {t.common.open}
                  </a>
                  <button
                    type="button"
                    disabled={uploading !== null}
                    onClick={() => fileInput.current?.click()}
                    className={linkButton}
                  >
                    {uploading === "file" ? t.common.loading : t.common.replace}
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, fileUrl: "", fileName: "", fileSize: null })}
                    className={dangerButton}
                  >
                    {t.common.remove}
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
                  {uploading === "file" ? t.common.loading : t.training.attachFile}
                </button>
              )}
              <input
                ref={fileInput}
                type="file"
                accept={TRAINING_FILE_ACCEPT}
                className="hidden"
                onChange={(e) => e.target.files?.[0] && attachFile(e.target.files[0])}
              />
              <p className="mt-1 text-xs text-gray-500">{fill(t.training.fileHint, { mb: MAX_MB })}</p>
            </div>

            <label className="block">
              <span className={captionClass}>{t.training.link}</span>
              <input
                type="url"
                inputMode="url"
                placeholder="https://"
                pattern="https?://.+"
                title={t.training.linkFormat}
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
              {t.training.published}
            </label>

            {error && <p className={errorClass}>{error}</p>}

            <div className="flex gap-2">
              <button type="submit" disabled={isSaving || uploading !== null} className={primaryButton}>
                {isSaving ? t.common.saving : editingId ? t.common.save : t.training.addMaterial}
              </button>
              {editingId && (
                <button type="button" onClick={cancelMaterial} className={cancelButton}>
                  {t.common.cancel}
                </button>
              )}
            </div>
          </>
        )}
      </form>

      {sections.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-900">{fill(t.training.materialsTotal, { n: materialsTotal })}</h2>
          {listError && <p className={errorClass}>{listError}</p>}
          {sections.map((section) => (
            <div key={section.id} className="overflow-hidden rounded-lg border border-gray-200 bg-white">
              <p className="border-b border-gray-100 bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-gray-500">
                {section.title}
              </p>
              {section.materials.length === 0 ? (
                <p className="px-4 py-3 text-sm text-gray-500">{t.training.sectionEmpty}</p>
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
                                  {t.training.draft}
                                </span>
                              )}
                            </p>
                            <p className="break-words text-xs text-gray-500">
                              {materialSummary(material, t, locale)}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <button type="button" onClick={() => togglePublished(material)} className={linkButton}>
                            {material.isPublished ? t.training.toDraft : t.training.publish}
                          </button>
                          <button type="button" onClick={() => editMaterial(material)} className={linkButton}>
                            {t.common.edit}
                          </button>
                          <button type="button" onClick={() => deleteMaterial(material)} className={dangerButton}>
                            {t.common.delete}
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
