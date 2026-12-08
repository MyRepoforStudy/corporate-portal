import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_VACANCY_INFO, VACANCY_INFO_KEY, parseVacancyInfo, type VacancyInfo } from "@/lib/vacancy-info";

/**
 * The "work at BNK" block of the vacancies page: what HR saved, else the default text of the vacancy poster.
 * Never throws: the vacancies page must open even if the setting cannot be read.
 */
export async function getVacancyInfo(): Promise<{ info: VacancyInfo; saved: boolean }> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: VACANCY_INFO_KEY } });
    const info = row ? parseVacancyInfo(row.value) : null;
    return info ? { info, saved: true } : { info: DEFAULT_VACANCY_INFO, saved: false };
  } catch {
    return { info: DEFAULT_VACANCY_INFO, saved: false };
  }
}

export async function saveVacancyInfo(info: VacancyInfo): Promise<VacancyInfo> {
  const json = {
    show: info.show,
    intro: info.intro,
    translations: info.translations ?? {},
    groups: info.groups.map((group) => ({
      title: group.title,
      translations: group.translations ?? {},
      items: group.items.map((item) => ({
        icon: item.icon,
        title: item.title,
        text: item.text,
        translations: item.translations ?? {},
      })),
    })),
  } satisfies Prisma.InputJsonObject;
  await prisma.siteSetting.upsert({
    where: { key: VACANCY_INFO_KEY },
    create: { key: VACANCY_INFO_KEY, value: json },
    update: { value: json },
  });
  return info;
}
