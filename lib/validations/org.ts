import { z } from "zod";
import { translationsSchema } from "@/lib/validations/translations";

/** Optional free text of a department: "" or null = none, missing = leave the stored value as it is. */
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullable()
    .optional()
    .transform((value) => (value === undefined ? undefined : value || null));

export const DEPARTMENT_DIRECTIONS_MAX = 12;

export const departmentSchema = z.object({
  name: z.string().trim().min(2, "Минимум 2 символа").max(200),
  parentId: z.string().cuid().nullable().optional(),
  headEmployeeId: z.string().cuid().nullable().optional(),
  order: z.coerce.number().int("Должно быть целым числом").min(0).max(10000).default(0),
  isPublished: z.boolean().default(true),
  // A key of lib/department-icons.ts; "" or null = pick the icon from the name. Missing = leave as it is.
  // An unknown key is harmless: the org chart falls back to the automatic icon.
  icon: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{0,40}$/, "Неизвестная иконка")
    .nullable()
    .optional()
    .transform((value) => (value === undefined ? undefined : value || null)),
  // The side panel of the org chart: «Основные функции и задачи», the contacts and the main directions.
  description: optionalText(1000, "Функции и задачи — не больше 1000 символов"),
  phone: optionalText(40, "Телефон — не больше 40 символов"),
  email: optionalText(120, "E-mail — не больше 120 символов").refine(
    (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    "Проверьте e-mail подразделения"
  ),
  location: optionalText(200, "Расположение — не больше 200 символов"),
  // One direction per line in the admin form; empty lines are dropped there. Missing = leave as it is.
  directions: z
    .array(z.string().trim().min(1).max(160, "Направление — не больше 160 символов"))
    .max(DEPARTMENT_DIRECTIONS_MAX, `Не больше ${DEPARTMENT_DIRECTIONS_MAX} направлений`)
    .optional(),
  // name, description, location and directions (one per line) in Kazakh and Korean. Missing = leave as it is.
  translations: translationsSchema({ name: 200, description: 1000, location: 200, directions: 2400 }),
});

// Admin -> Отделы, «Первая страница «Оргструктуры»»: who oversees a block (null = nobody, the block goes to the
// row of the head of the top department). The route checks that the employee exists.
export const departmentCuratorSchema = z.object({
  curatorEmployeeId: z.string().trim().min(1, "Выберите сотрудника").max(64).nullable(),
});

export const positionSchema = z.object({
  title: z.string().trim().min(2, "Минимум 2 символа").max(150),
  rank: z.coerce.number().int("Должно быть целым числом").min(0).max(1000).default(0),
  translations: translationsSchema({ title: 150 }),
});

export const employeeSchema = z.object({
  fullName: z.string().trim().min(2, "Минимум 2 символа").max(200),
  email: z.string().trim().email("Некорректный email"),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? v : undefined)),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? v : undefined)),
  birthDate: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? new Date(v) : undefined)),
  hireDate: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? new Date(v) : undefined)),
  departmentId: z.string().cuid("Выберите отдел"),
  positionId: z.string().cuid("Выберите должность"),
  activityArea: z
    .string()
    .trim()
    .max(200)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? v : undefined)),
  // "" clears the location (stored as null); a missing key leaves it untouched,
  // which the bulk "apply" in the admin relies on (it sends no location at all).
  location: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "" ? null : v)),
});

// The absence window of an employee (Admin -> Сотрудники). The vacation day counters of the Employee table are
// not edited for now: the vacation balance comes back in a later version.
export const vacationSchema = z.object({
  vacationStart: z.coerce.date().nullable().optional(),
  vacationEnd: z.coerce.date().nullable().optional(),
  // What the window means: vacation, sick leave or maternity leave. Missing = leave as it is.
  absenceType: z.enum(["VACATION", "SICK_LEAVE", "MATERNITY"]).optional(),
});

export type DepartmentInput = z.infer<typeof departmentSchema>;
export type PositionInput = z.infer<typeof positionSchema>;
export type EmployeeInput = z.infer<typeof employeeSchema>;
export type VacationInput = z.infer<typeof vacationSchema>;
