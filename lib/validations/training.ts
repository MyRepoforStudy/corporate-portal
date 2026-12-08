import { z } from "zod";
import { translationsSchema } from "@/lib/validations/translations";

/** Empty or missing -> null; otherwise trimmed and at most `max` characters. */
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullish()
    .transform((value) => value || null);

export const trainingSectionSchema = z.object({
  title: z.string().trim().min(2, "Название раздела: минимум 2 символа").max(150, "Название раздела: до 150 символов"),
  description: optionalText(500, "Описание раздела: до 500 символов"),
  order: z.coerce.number().int().min(0).max(1000).default(0),
  translations: translationsSchema({ title: 150, description: 500 }),
});

/** A document uploaded through /api/admin/training/upload: /uploads/<name>.<pdf|doc|docx|xls|xlsx|ppt|pptx>. */
export const TRAINING_FILE_URL = /^\/uploads\/[A-Za-z0-9._-]+\.(?:pdf|docx?|xlsx?|pptx?)$/i;

export const trainingMaterialSchema = z
  .object({
    sectionId: z.string().trim().min(1, "Выберите раздел"),
    title: z.string().trim().min(2, "Название: минимум 2 символа").max(200, "Название: до 200 символов"),
    content: optionalText(50000, "Текст: до 50 000 символов"),
    fileUrl: optionalText(300, "Загрузите файл заново").refine(
      (value) => value === null || TRAINING_FILE_URL.test(value),
      "Загрузите файл заново"
    ),
    fileName: optionalText(255, "Имя файла: до 255 символов"),
    fileSize: z.number().int().min(0).nullish().transform((value) => value ?? null),
    // Only http(s): a "javascript:" address in a link would run on the click.
    linkUrl: optionalText(2000, "Ссылка: до 2000 символов").refine(
      (value) => value === null || /^https?:\/\/[^\s/?#]+[^\s]*$/i.test(value),
      "Ссылка должна начинаться с http:// или https://"
    ),
    isPublished: z.boolean().default(true),
    order: z.coerce.number().int().min(0).max(1000).default(0),
    translations: translationsSchema({ title: 200, content: 50000 }),
  })
  .refine((material) => material.content || material.fileUrl || material.linkUrl, {
    message: "Добавьте текст, файл или ссылку",
    path: ["content"],
  })
  // Without a file there is no file name or size; a file always has a name (its address, if nothing better).
  .transform((material) =>
    material.fileUrl
      ? { ...material, fileName: material.fileName ?? material.fileUrl.split("/").pop()! }
      : { ...material, fileName: null, fileSize: null }
  );

export type TrainingSectionInput = z.infer<typeof trainingSectionSchema>;
export type TrainingMaterialInput = z.infer<typeof trainingMaterialSchema>;
