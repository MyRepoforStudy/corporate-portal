import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_VACANCY_SETTINGS,
  VACANCY_SETTINGS_KEY,
  parseVacancySettings,
  type VacancySettings,
} from "@/lib/vacancy-settings";

/** Never throws: without the table (migration not run yet) the board just does not accept applications. */
export async function getVacancySettings(): Promise<VacancySettings> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: VACANCY_SETTINGS_KEY } });
    return row ? parseVacancySettings(row.value) : DEFAULT_VACANCY_SETTINGS;
  } catch {
    return DEFAULT_VACANCY_SETTINGS;
  }
}

export async function saveVacancySettings(value: VacancySettings): Promise<VacancySettings> {
  const json = { hrEmail: value.hrEmail } satisfies Prisma.InputJsonObject;
  const row = await prisma.siteSetting.upsert({
    where: { key: VACANCY_SETTINGS_KEY },
    create: { key: VACANCY_SETTINGS_KEY, value: json },
    update: { value: json },
  });
  return parseVacancySettings(row.value);
}
