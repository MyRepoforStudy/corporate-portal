import { z } from "zod";

// Settings of the internal job board (Admin -> Вакансии), stored in SiteSetting like the appearance.
// Pure, so the admin page (browser) can share the types.

export const VACANCY_SETTINGS_KEY = "vacancies";

export interface VacancySettings {
  /** Where the resumes go. Null = applications are not accepted yet. */
  hrEmail: string | null;
}

export const DEFAULT_VACANCY_SETTINGS: VacancySettings = { hrEmail: null };

const stored = z.object({
  hrEmail: z.string().trim().email().nullable().catch(null),
});

export function parseVacancySettings(value: unknown): VacancySettings {
  const object = typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
  return { ...DEFAULT_VACANCY_SETTINGS, ...stored.parse({ hrEmail: null, ...object }) };
}

/** What the admin form sends: an e-mail address, or an empty string to switch applications off. */
export const vacancySettingsInputSchema = z.object({
  hrEmail: z
    .string()
    .trim()
    .max(200)
    .email("Некорректный e-mail")
    .or(z.literal(""))
    .transform((value) => value || null),
});
