// Checks of a resume uploaded for an internal vacancy. Pure (no I/O) so it can be tested on its own.
// The file is never stored by the portal: it is attached to the e-mail to HR and dropped.

export const RESUME_MAX_BYTES = 10 * 1024 * 1024; // most mail servers refuse bigger attachments

/** The error text is shown to the employee. */
export class ResumeFileError extends Error {}

const TYPES: Record<string, { contentType: string; looksLike: (bytes: Uint8Array) => boolean }> = {
  pdf: { contentType: "application/pdf", looksLike: (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46]) }, // %PDF
  docx: {
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    looksLike: (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]), // a zip archive
  },
  odt: { contentType: "application/vnd.oasis.opendocument.text", looksLike: (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]) },
  doc: {
    contentType: "application/msword",
    looksLike: (b) => startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), // OLE2, old Word
  },
  rtf: { contentType: "application/rtf", looksLike: (b) => startsWith(b, [0x7b, 0x5c, 0x72, 0x74, 0x66]) }, // {\rtf
};

export const RESUME_EXTENSIONS = Object.keys(TYPES);

function startsWith(bytes: Uint8Array, prefix: number[]): boolean {
  return bytes.length >= prefix.length && prefix.every((value, i) => bytes[i] === value);
}

/** A safe file name for the attachment: no folders, no control characters, not too long. */
export function safeAttachmentName(name: string, extension: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/\.[^.]*$/, "")
    .replace(/[\u0000-\u001f\u007f"<>:|?*]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  return `${cleaned || "resume"}.${extension}`;
}

/** Throws ResumeFileError with a message for the employee; returns what the attachment needs. */
export function checkResume(name: string, bytes: Uint8Array): { filename: string; contentType: string } {
  if (bytes.length === 0) throw new ResumeFileError("Файл пустой");
  if (bytes.length > RESUME_MAX_BYTES) throw new ResumeFileError("Файл больше 10 МБ");
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  const type = TYPES[extension];
  if (!type) throw new ResumeFileError("Подойдёт файл PDF, DOC, DOCX, RTF или ODT");
  if (!type.looksLike(bytes)) {
    throw new ResumeFileError("Файл не похож на документ своего формата: сохраните резюме заново и попробуйте ещё раз");
  }
  return { filename: safeAttachmentName(name, extension), contentType: type.contentType };
}
