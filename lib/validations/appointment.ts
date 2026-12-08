import { z } from "zod";
import { translationsSchema } from "@/lib/validations/translations";

/** Admin -> Кадровые назначения: one appointment. */
export const appointmentSchema = z.object({
  employeeId: z.string({ required_error: "Выберите сотрудника" }).cuid("Выберите сотрудника из справочника"),
  positionTitle: z
    .string()
    .trim()
    .min(2, "Укажите новую должность")
    .max(150, "Должность — не длиннее 150 символов"),
  departmentName: z
    .string()
    .trim()
    .max(150, "Подразделение — не длиннее 150 символов")
    .nullable()
    .optional()
    .transform((value) => value || null),
  // "YYYY-MM-DD" from a date input -> that day at 00:00 UTC, like the other dates of the portal.
  appointedAt: z
    .string({ required_error: "Укажите дату назначения" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату назначения")
    .refine((value) => !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime()), "Некорректная дата")
    .transform((value) => new Date(`${value}T00:00:00.000Z`)),
  note: z
    .string()
    .trim()
    .max(300, "Примечание — не длиннее 300 символов")
    .nullable()
    .optional()
    .transform((value) => value || null),
  translations: translationsSchema({ positionTitle: 150, departmentName: 150, note: 300 }),
});

export type AppointmentInput = z.infer<typeof appointmentSchema>;
