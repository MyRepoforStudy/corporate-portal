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

const ids = (max: number, message: string) =>
  z
    .array(z.string().trim().min(1).max(40))
    .max(max, message)
    .default([])
    .transform((list) => [...new Set(list)]);

export const kbSpaceCreateSchema = z.object({
  departmentId: z.string().trim().min(1, "Выберите подразделение"),
  description: optionalText(500, "Описание: до 500 символов"),
});

export const kbSpaceUpdateSchema = z.object({
  description: optionalText(500, "Описание: до 500 символов"),
  translations: translationsSchema({ description: 500 }),
});

export const kbEditorsSchema = z.object({
  userIds: ids(100, "Не больше 100 редакторов"),
});

export const kbSectionSchema = z
  .object({
    title: z.string().trim().min(2, "Название раздела: минимум 2 символа").max(150, "Название раздела: до 150 символов"),
    description: optionalText(500, "Описание раздела: до 500 символов"),
    order: z.coerce.number().int().min(0).max(1000).default(0),
    access: z.enum(["ALL", "DEPARTMENT", "SELECTED"], { errorMap: () => ({ message: "Выберите, кто видит раздел" }) }),
    allowedDepartmentIds: ids(200, "Не больше 200 отделов"),
    allowedUserIds: ids(500, "Не больше 500 сотрудников"),
    translations: translationsSchema({ title: 150, description: 500 }),
  })
  .refine(
    (section) => section.access !== "SELECTED" || section.allowedDepartmentIds.length + section.allowedUserIds.length > 0,
    { message: "Укажите хотя бы один отдел или сотрудника, которым открыт раздел", path: ["allowedDepartmentIds"] }
  )
  // The lists matter only for SELECTED: a section switched to another level forgets them.
  .transform((section) =>
    section.access === "SELECTED" ? section : { ...section, allowedDepartmentIds: [], allowedUserIds: [] }
  );

export const kbPageCreateSchema = z.object({
  title: z.string().trim().min(2, "Название: минимум 2 символа").max(200, "Название: до 200 символов"),
});

export const kbPageUpdateSchema = z.object({
  title: z.string().trim().min(2, "Название: минимум 2 символа").max(200, "Название: до 200 символов"),
  content: z.string().max(100000, "Текст: до 100 000 символов").default(""),
  sectionId: z.string().trim().min(1, "Выберите раздел"),
  isPublished: z.boolean(),
  order: z.coerce.number().int().min(0).max(1000).default(0),
  translations: translationsSchema({ title: 200, content: 100000 }),
});

export const kbRestoreSchema = z.object({
  versionId: z.string().trim().min(1),
});

export type KbSectionInput = z.infer<typeof kbSectionSchema>;
export type KbPageUpdateInput = z.infer<typeof kbPageUpdateSchema>;
