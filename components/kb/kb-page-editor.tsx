"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus, Paperclip, Trash2 } from "lucide-react";
import { RichText } from "@/components/about/rich-text";
import { kbFileIcon } from "@/components/kb/file-icon";
import { fill, formatFileSize } from "@/lib/i18n/format";
import { langValue, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { KB_FILE_ACCEPT, KB_FILE_MAX_BYTES, KB_IMAGE_ACCEPT, KB_IMAGE_MAX_BYTES, kbFileUrl } from "@/lib/kb";
import { useI18n } from "@/components/i18n-provider";
import { LangTabs } from "@/components/admin/lang-tabs";
import {
  captionClass,
  dangerButton,
  errorClass,
  inputClass,
  linkButton,
  primaryButton,
  useKbApi,
} from "@/components/kb/kb-client";

export interface KbEditorFile {
  id: string;
  fileName: string;
  size: number;
}

interface Uploaded {
  id: string;
  url: string;
  fileName: string;
  size: number;
}

const FILE_MB = Math.round(KB_FILE_MAX_BYTES / (1024 * 1024));
const IMAGE_MB = Math.round(KB_IMAGE_MAX_BYTES / (1024 * 1024));
const FIELDS = ["title", "content"] as const;

interface PageForm {
  id: string;
  /** Russian (the row's own columns); Kazakh and Korean are in `translations`. */
  title: string;
  content: string;
  translations: Translations;
  sectionId: string;
  isPublished: boolean;
  order: number;
}

/** Writing a page: title and text in three languages, section, pictures, files, draft or published. */
export function KbPageEditor({
  page,
  sections,
  spaceId,
  initialFiles,
}: {
  page: PageForm;
  /** Section names in the reader's language. */
  sections: { id: string; title: string }[];
  spaceId: string;
  initialFiles: KbEditorFile[];
}) {
  const router = useRouter();
  const { t, send, errorText } = useKbApi();
  const { locale } = useI18n();
  const [form, setForm] = useState(page);
  const [lang, setLang] = useState<EditLang>("ru");
  const [files, setFiles] = useState(initialFiles);
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState<"file" | "image" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);

  const dirty =
    form.title !== page.title ||
    form.content !== page.content ||
    JSON.stringify(form.translations) !== JSON.stringify(page.translations) ||
    form.sectionId !== page.sectionId ||
    form.isPublished !== page.isPublished ||
    form.order !== page.order;

  // Closing the tab or reloading with unsaved text asks first (the browser shows its own question).
  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (dirty && !leaving.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  async function upload(field: "file" | "image", file: File): Promise<Uploaded | { error: string }> {
    const body = new FormData();
    body.append(field, file);
    const res = await fetch(`/api/kb/pages/${page.id}/files`, { method: "POST", body }).catch(() => null);
    if (!res?.ok) return { error: await errorText(res) };
    return (await res.json()) as Uploaded;
  }

  function setText(field: (typeof FIELDS)[number], text: string) {
    setForm((current) =>
      lang === "ru"
        ? { ...current, [field]: text }
        : { ...current, translations: withTranslation(current.translations, lang, field, text) }
    );
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.title.trim().length < 2) {
      setLang("ru");
      return;
    }
    setBusy(true);
    const result = await send("PUT", `/api/kb/pages/${page.id}`, {
      title: form.title,
      content: form.content,
      translations: form.translations,
      sectionId: form.sectionId,
      isPublished: form.isPublished,
      order: form.order,
    });
    if (result.error) {
      setBusy(false);
      setError(result.error);
      return;
    }
    leaving.current = true;
    router.push(`/kb/page/${page.id}`);
    router.refresh();
  }

  async function removePage() {
    const note = files.length > 0 ? fill(t.pageFilesWillBeDeleted, { n: files.length }) : "";
    if (!confirm(`${fill(t.confirmDeletePage, { title: page.title })}${note}`)) return;
    setBusy(true);
    const result = await send("DELETE", `/api/kb/pages/${page.id}`);
    if (result.error) {
      setBusy(false);
      setError(result.error);
      return;
    }
    leaving.current = true;
    router.push(`/kb/${spaceId}`);
    router.refresh();
  }

  async function attach(file: File) {
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
    if (file.size > KB_FILE_MAX_BYTES) {
      setError(fill(t.fileTooBig, { mb: FILE_MB }));
      return;
    }
    setUploading("file");
    const result = await upload("file", file);
    setUploading(null);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setFiles((current) => [...current, { id: result.id, fileName: result.fileName, size: result.size }]);
  }

  async function detach(file: KbEditorFile) {
    if (!confirm(fill(t.confirmDeleteFile, { name: file.fileName }))) return;
    const result = await send("DELETE", `/api/kb/files/${file.id}`);
    if (result.error) {
      setError(result.error);
      return;
    }
    setFiles((current) => current.filter((item) => item.id !== file.id));
  }

  /**
   * Uploads a picture and puts ![](address) on a line of its own at the cursor (at the end while previewing), in the
   * text of the language being edited.
   */
  async function insertImage(file: File) {
    setError(null);
    if (imageInput.current) imageInput.current.value = "";
    if (file.size > KB_IMAGE_MAX_BYTES) {
      setError(fill(t.imageTooBig, { mb: IMAGE_MB }));
      return;
    }
    setUploading("image");
    const result = await upload("image", file);
    setUploading(null);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    const area = preview ? null : contentRef.current;
    const text = langValue(form.translations, lang, "content", form.content);
    const before = text.slice(0, area ? area.selectionStart : text.length).replace(/\s+$/, "");
    const after = text.slice(area ? area.selectionEnd : text.length).replace(/^\s+/, "");
    setText("content", `${before}${before ? "\n\n" : ""}![](${kbFileUrl(result.id)})${after ? "\n\n" : ""}${after}`);
  }

  const content = langValue(form.translations, lang, "content", form.content);
  // The preview of a language without its own text shows the Russian one, as its readers would see it.
  const previewText = content.trim() ? content : form.content;

  return (
    <form onSubmit={save} className="space-y-4" data-kb-editor>
      <LangTabs value={lang} onChange={setLang} translations={form.translations} fields={FIELDS} />
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_14rem_6rem]">
        <label className="block">
          <span className={captionClass}>{t.name}</span>
          <input
            value={langValue(form.translations, lang, "title", form.title)}
            onChange={(event) => setText("title", event.target.value)}
            placeholder={lang === "ru" ? undefined : form.title}
            minLength={lang === "ru" ? 2 : undefined}
            maxLength={200}
            required={lang === "ru"}
            className={`${inputClass} text-base font-medium`}
          />
        </label>
        <label className="block">
          <span className={captionClass}>{t.section}</span>
          <select
            value={form.sectionId}
            onChange={(event) => setForm({ ...form, sectionId: event.target.value })}
            className={inputClass}
          >
            {sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={captionClass}>{t.order}</span>
          <input
            type="number"
            min={0}
            max={1000}
            value={form.order}
            onChange={(event) => setForm({ ...form, order: Number(event.target.value) || 0 })}
            className={inputClass}
          />
        </label>
      </div>
      {form.sectionId !== page.sectionId && (
        <p className="text-xs text-amber-700 dark:text-amber-300">{t.moveNote}</p>
      )}

      <div>
        <div className="mb-1 flex items-center justify-between gap-3">
          <span className="text-xs text-gray-500">{t.text}</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              disabled={uploading !== null}
              onClick={() => imageInput.current?.click()}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {uploading === "image" ? t.loading : t.insertImage}
            </button>
            <button
              type="button"
              onClick={() => setPreview((value) => !value)}
              className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300"
            >
              {preview ? t.editText : t.preview}
            </button>
          </div>
          <input
            ref={imageInput}
            type="file"
            accept={KB_IMAGE_ACCEPT}
            className="hidden"
            onChange={(event) => event.target.files?.[0] && insertImage(event.target.files[0])}
          />
        </div>
        {preview ? (
          <div className="min-h-[18rem] rounded-md border border-gray-200 px-4 py-3">
            {previewText.trim() ? <RichText text={previewText} /> : <p className="text-sm italic text-gray-500">{t.empty}</p>}
          </div>
        ) : (
          <textarea
            ref={contentRef}
            value={content}
            onChange={(event) => setText("content", event.target.value)}
            rows={18}
            maxLength={100000}
            className={`${inputClass} font-mono text-[13px] leading-relaxed`}
          />
        )}
        <details className="mt-2 text-xs text-gray-600">
          <summary className="cursor-pointer text-gray-700">{t.markdownHelpTitle}</summary>
          <pre className="mt-2 whitespace-pre-wrap rounded-md bg-gray-50 p-3 font-mono text-[12px] leading-relaxed text-gray-700">
            {t.markdownHelp}
          </pre>
        </details>
      </div>

      <div>
        <span className={captionClass}>{t.filesCaption}</span>
        {files.length > 0 && (
          <ul className="mb-2 divide-y divide-gray-100 rounded-md border border-gray-200">
            {files.map((file) => {
              const Icon = kbFileIcon(file.fileName);
              return (
                <li key={file.id} className="flex items-center gap-3 px-3 py-2">
                  <Icon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                  <a href={kbFileUrl(file.id)} target="_blank" rel="noopener" className="min-w-0 flex-1 truncate text-sm text-gray-800 hover:underline">
                    {file.fileName}
                  </a>
                  <span className="shrink-0 text-xs text-gray-500">{formatFileSize(file.size, locale)}</span>
                  <button
                    type="button"
                    onClick={() => detach(file)}
                    aria-label={fill(t.deleteFile, { name: file.fileName })}
                    className="shrink-0 rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <button
          type="button"
          disabled={uploading !== null}
          onClick={() => fileInput.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          {uploading === "file" ? t.loading : t.attachFile}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept={KB_FILE_ACCEPT}
          className="hidden"
          onChange={(event) => event.target.files?.[0] && attach(event.target.files[0])}
        />
        <p className="mt-1 text-xs text-gray-500">{fill(t.filesHint, { mb: FILE_MB })}</p>
      </div>

      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={form.isPublished}
          onChange={(event) => setForm({ ...form, isPublished: event.target.checked })}
        />
        {t.publishedLabel}
      </label>

      {error && <p className={errorClass}>{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <div className="flex items-center gap-3">
          <button type="submit" disabled={busy || uploading !== null} className={primaryButton}>
            {busy ? t.saving : t.save}
          </button>
          <Link href={`/kb/page/${page.id}`} className={linkButton}>
            {t.cancel}
          </Link>
        </div>
        <button type="button" onClick={removePage} disabled={busy} className={dangerButton}>
          {t.deletePage}
        </button>
      </div>
    </form>
  );
}
