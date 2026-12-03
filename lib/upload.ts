import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "@/lib/rbac";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

/** Validates and saves an uploaded image to public/uploads, returning its public URL. */
export async function saveUploadedImage(file: unknown): Promise<string> {
  if (!(file instanceof File)) {
    throw new ApiError(400, "Файл не найден в запросе");
  }
  if (file.size === 0) {
    throw new ApiError(400, "Пустой файл");
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new ApiError(400, "Файл превышает 5 МБ");
  }
  const extension = ALLOWED_TYPES[file.type];
  if (!extension) {
    throw new ApiError(400, "Допустимы только изображения: PNG, JPEG, WEBP, GIF");
  }

  await mkdir(UPLOAD_DIR, { recursive: true });

  const filename = `${randomUUID()}.${extension}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOAD_DIR, filename), buffer);

  return `/uploads/${filename}`;
}

const DOCUMENT_MAX_SIZE = 15 * 1024 * 1024; // 15 MB
// Matched by file extension rather than MIME type: browsers report
// inconsistent/generic content-types (e.g. application/octet-stream) for
// legacy Office formats like .doc/.xls, so extension is the reliable signal.
const ALLOWED_DOCUMENT_EXTENSIONS = new Set(["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx"]);

/**
 * Validates and saves an uploaded document to public/uploads, returning its public URL, original filename and size
 * in bytes. `maxBytes` is 15 MB unless the caller allows more (the materials of "Обучение": presentations are bigger).
 */
export async function saveUploadedDocument(
  file: unknown,
  maxBytes: number = DOCUMENT_MAX_SIZE
): Promise<{ url: string; name: string; size: number }> {
  if (!(file instanceof File)) {
    throw new ApiError(400, "Файл не найден в запросе");
  }
  if (file.size === 0) {
    throw new ApiError(400, "Пустой файл");
  }
  if (file.size > maxBytes) {
    throw new ApiError(400, `Файл превышает ${Math.round(maxBytes / (1024 * 1024))} МБ`);
  }
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_DOCUMENT_EXTENSIONS.has(extension)) {
    throw new ApiError(400, "Допустимые форматы: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX");
  }

  await mkdir(UPLOAD_DIR, { recursive: true });

  const filename = `${randomUUID()}.${extension}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOAD_DIR, filename), buffer);

  return { url: `/uploads/${filename}`, name: file.name, size: file.size };
}

/**
 * Deletes a file of public/uploads by its address ("/uploads/<name>"), e.g. the file of a deleted training material.
 * Any other address, or a file that is already gone, is left alone.
 */
export async function removeUploadedFile(url: string | null | undefined): Promise<void> {
  const name = url ? /^\/uploads\/([A-Za-z0-9_-][A-Za-z0-9._-]*)$/.exec(url)?.[1] : undefined;
  if (!name || name.includes("..")) return;
  await unlink(path.join(UPLOAD_DIR, name)).catch(() => undefined);
}
