// "База знаний": what the pages, the editors and the API share. No server-only imports: client components use it too.

export type KbAccessLevel = "ALL" | "DEPARTMENT" | "SELECTED";
export const KB_ACCESS_LEVELS: KbAccessLevel[] = ["ALL", "DEPARTMENT", "SELECTED"];

/** How the editor screens (Russian only, like the admin panel) name and explain the levels. */
export const KB_ACCESS_RU: Record<KbAccessLevel, { label: string; hint: string }> = {
  ALL: { label: "Весь банк", hint: "Любой сотрудник, вошедший в портал" },
  DEPARTMENT: { label: "Подразделение", hint: "Сотрудники этого подразделения и всех отделов внутри него" },
  SELECTED: { label: "Выбранные", hint: "Только указанные отделы (вместе с отделами внутри) и сотрудники" },
};

/** A file attached to a page: documents, archives, schemes; served for download (PDF and pictures open in the browser). */
export const KB_FILE_MAX_BYTES = 50 * 1024 * 1024;
/** A picture inside the text of a page. */
export const KB_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** Extension -> content type the file is served with. Anything else (programs, scripts, web pages) is refused. */
export const KB_FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  rtf: "application/rtf",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
  txt: "text/plain; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  vsd: "application/vnd.visio",
  vsdx: "application/vnd.ms-visio.drawing",
  zip: "application/zip",
  "7z": "application/x-7z-compressed",
  rar: "application/vnd.rar",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

export const KB_IMAGE_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

/** What the file pickers offer (the server checks the extension again). */
export const KB_FILE_ACCEPT = Object.keys(KB_FILE_TYPES)
  .map((extension) => `.${extension}`)
  .join(",");
export const KB_IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

/** "Регламент.PDF" -> "pdf"; "" when the name has no extension. */
export function kbExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** Where a file of a page is opened: /api/kb/files/<id> (it checks the reader's access). */
export function kbFileUrl(id: string): string {
  return `/api/kb/files/${id}`;
}

/** "3 страницы", "11 страниц" for the Russian editor screens. */
export function pagesCountRu(n: number): string {
  const lastTwo = n % 100;
  const last = n % 10;
  const word =
    lastTwo >= 11 && lastTwo <= 14 ? "страниц" : last === 1 ? "страница" : last >= 2 && last <= 4 ? "страницы" : "страниц";
  return `${n} ${word}`;
}

/** The text of a page without its Markdown marks, for a line of preview under the title. */
export function kbExcerpt(content: string, max = 160): string {
  const text = content
    .replace(/!\[[^\]\n]*\]\([^)\s]+\)/g, " ")
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, "$1")
    .replace(/^\s*(?:#{2,3}|[-*•>]|\d+[.)])\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
