// "Обучение": what the page, the admin panel and the API share. No server-only imports: client components use it too.

/** A material's file may be bigger than other documents of the portal: presentations with pictures easily pass 15 MB. */
export const TRAINING_FILE_MAX_BYTES = 50 * 1024 * 1024;

/** What the file picker of the admin panel offers (the server checks the extension again). */
export const TRAINING_FILE_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx";

/** "Положение.PDF" -> "pdf"; "" when the name has no extension. */
export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** "https://forms.office.com/r/abc" -> "forms.office.com"; the address itself when it cannot be parsed. */
export function linkHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** "1 материал", "3 материала", "11 материалов" (a message of the API; the admin panel counts in its own language). */
export function materialsCountRu(n: number): string {
  const lastTwo = n % 100;
  const last = n % 10;
  const word =
    lastTwo >= 11 && lastTwo <= 14 ? "материалов" : last === 1 ? "материал" : last >= 2 && last <= 4 ? "материала" : "материалов";
  return `${n} ${word}`;
}

/** A material added in the last two weeks gets the "Новое" mark. */
export const TRAINING_NEW_DAYS = 14;

export function isNewMaterial(createdAt: Date | string, now: Date = new Date()): boolean {
  const created = typeof createdAt === "string" ? new Date(createdAt) : createdAt;
  return now.getTime() - created.getTime() < TRAINING_NEW_DAYS * 24 * 60 * 60 * 1000;
}
