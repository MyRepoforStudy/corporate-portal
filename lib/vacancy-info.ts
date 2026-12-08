import { z } from "zod";
import { VACANCY_INFO_ICONS, VACANCY_INFO_LIMITS as L, type VacancyInfo } from "@/lib/vacancy-info-types";
import { translationsSchema } from "@/lib/validations/translations";

// The checks of the "work at BNK" block (Admin -> Вакансии). Pure (no database), so it can be tested on its own.

export * from "@/lib/vacancy-info-types";

const itemSchema = z.object({
  icon: z.enum(VACANCY_INFO_ICONS, { errorMap: () => ({ message: "Выберите значок" }) }),
  title: z.string().trim().min(1, "Укажите заголовок пункта").max(L.title, `Заголовок — не длиннее ${L.title} символов`),
  text: z.string().trim().min(1, "Напишите текст пункта").max(L.text, `Текст — не длиннее ${L.text} символов`),
  translations: translationsSchema({ title: L.title, text: L.text }),
});

const groupSchema = z.object({
  title: z.string().trim().min(1, "Укажите заголовок группы").max(L.title, `Заголовок — не длиннее ${L.title} символов`),
  items: z
    .array(itemSchema)
    .min(1, "В группе нужен хотя бы один пункт")
    .max(L.items, `Не больше ${L.items} пунктов в группе`),
  translations: translationsSchema({ title: L.title }),
});

export const vacancyInfoSchema = z.object({
  show: z.boolean(),
  intro: z.string().trim().max(L.intro, `Вводная фраза — не длиннее ${L.intro} символов`),
  groups: z.array(groupSchema).max(L.groups, `Не больше ${L.groups} групп`),
  translations: translationsSchema({ intro: L.intro }),
});

/** What is stored; null when there is nothing usable (then the default text is shown). */
export function parseVacancyInfo(value: unknown): VacancyInfo | null {
  const parsed = vacancyInfoSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** The first problem of the form with its place: "Группа 2, пункт 3: Напишите текст пункта". */
export function vacancyInfoIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Ошибка в данных";
  // A wrong type means a broken request, not a mistake in the form; zod would say it in English.
  const message = issue.code === z.ZodIssueCode.invalid_type ? "Ошибка в данных" : issue.message;
  const [, group, , item] = issue.path;
  const where = [
    typeof group === "number" ? `Группа ${group + 1}` : null,
    typeof item === "number" ? `пункт ${item + 1}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return where ? `${where}: ${message}` : message;
}

/** One line for the audit log. */
export function describeVacancyInfo(info: VacancyInfo): string {
  const items = info.groups.reduce((sum, group) => sum + group.items.length, 0);
  return `${info.show ? "показывается" : "скрыт"}; групп: ${info.groups.length}, пунктов: ${items}`;
}
