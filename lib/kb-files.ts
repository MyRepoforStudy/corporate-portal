// "База знаний": the files of pages on disk. Server only.
//
// They lie in public/uploads/kb/ - inside the volume that already keeps the portal's uploads, so nothing new has to
// be mounted on the server - under random names without an extension. That folder is never served as it is:
// middleware.ts answers 404 to any address in it, and the name on disk never leaves the server. A file is read only
// through /api/kb/files/<id>, which checks that the reader may read its page.

import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "@/lib/rbac";
import { KB_FILE_MAX_BYTES, KB_FILE_TYPES, KB_IMAGE_MAX_BYTES, KB_IMAGE_TYPES, kbExtension } from "@/lib/kb";

export const KB_FILES_DIR = path.join(process.cwd(), "public", "uploads", "kb");

const STORED_NAME = /^[0-9a-f-]{36}$/;

/** Path of a stored file; throws on anything that is not a name this module made. */
export function kbFilePath(storedName: string): string {
  if (!STORED_NAME.test(storedName)) throw new ApiError(404, "Не найдено");
  return path.join(KB_FILES_DIR, storedName);
}

export interface SavedKbFile {
  storedName: string;
  fileName: string;
  size: number;
  mimeType: string;
  isImage: boolean;
}

/** Checks and writes an uploaded file: `kind` "image" - a picture for the text, "file" - an attachment. */
export async function saveKbFile(file: unknown, kind: "image" | "file"): Promise<SavedKbFile> {
  if (!(file instanceof File)) throw new ApiError(400, "Файл не найден в запросе");
  if (file.size === 0) throw new ApiError(400, "Пустой файл");

  const maxBytes = kind === "image" ? KB_IMAGE_MAX_BYTES : KB_FILE_MAX_BYTES;
  if (file.size > maxBytes) throw new ApiError(400, `Файл больше ${Math.round(maxBytes / (1024 * 1024))} МБ`);

  const extension = kbExtension(file.name);
  const types = kind === "image" ? KB_IMAGE_TYPES : KB_FILE_TYPES;
  const mimeType = types[extension];
  if (!mimeType) {
    throw new ApiError(
      400,
      kind === "image"
        ? "Вставить можно только картинку: PNG, JPEG, WEBP или GIF"
        : "Такой тип файла не принимается. Можно: документы, таблицы, презентации, PDF, TXT, CSV, схемы Visio, архивы и картинки"
    );
  }

  // The name as the user sees it: without folders some browsers add, not longer than the database comfortably keeps.
  const fileName = (file.name.split(/[\\/]/).pop() ?? file.name).slice(-200) || `file.${extension}`;

  await mkdir(KB_FILES_DIR, { recursive: true });
  const storedName = randomUUID();
  await writeFile(path.join(KB_FILES_DIR, storedName), Buffer.from(await file.arrayBuffer()));

  return { storedName, fileName, size: file.size, mimeType, isImage: kind === "image" };
}

/** Removes a stored file; a file that is already gone is fine. */
export async function removeKbFile(storedName: string): Promise<void> {
  if (!STORED_NAME.test(storedName)) return;
  await unlink(path.join(KB_FILES_DIR, storedName)).catch(() => undefined);
}
