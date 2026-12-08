import { z } from "zod";
import { translationsSchema } from "@/lib/validations/translations";

/** "YYYY-MM-DD" from a date input -> that day (00:00 UTC, like the other dates of the portal); "" -> no deadline. */
const optionalDay = z
  .string()
  .trim()
  .nullable()
  .optional()
  .refine((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value), "Дата в формате ГГГГ-ММ-ДД")
  .transform((value) => (value ? new Date(value) : null));

export const jobPostingSchema = z.object({
  title: z.string().trim().min(3, "Название: минимум 3 символа").max(150, "Название: не длиннее 150 символов"),
  departmentId: z
    .string()
    .cuid()
    .nullable()
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
  location: z
    .string()
    .trim()
    .max(150, "Место работы: не длиннее 150 символов")
    .nullable()
    .optional()
    .transform((value) => value || null),
  description: z
    .string()
    .trim()
    .min(10, "Опишите вакансию: минимум 10 символов")
    .max(20000, "Описание длиннее 20 000 символов"),
  closesAt: optionalDay,
  // A photo uploaded to this portal (Admin -> Вакансии -> «Обложка»), nothing from outside.
  imageUrl: z
    .string()
    .trim()
    .regex(/^\/uploads\/[\w.-]+$/, "Обложка: загрузите картинку через кнопку «Загрузить»")
    .nullable()
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
  isOpen: z.boolean().default(true),
  // title, location and description in Kazakh and Korean. Missing = leave the stored ones (opening / closing).
  translations: translationsSchema({ title: 150, location: 150, description: 20000 }),
});

export type JobPostingInput = z.infer<typeof jobPostingSchema>;
