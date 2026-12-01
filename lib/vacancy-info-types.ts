// The "work at BNK" block of the vacancies page: conditions and what comes after the probation period. Edited in
// Admin -> Вакансии (HR and admin) and stored in SiteSetting; until then the text of the bank's vacancy poster.
// No zod here, so the admin form in the browser can share it; the checks live in lib/vacancy-info.ts.

export const VACANCY_INFO_KEY = "vacancy-info";

export const VACANCY_INFO_ICONS = [
  "map-pin",
  "building",
  "clock",
  "calendar",
  "dumbbell",
  "languages",
  "gift",
  "trophy",
  "medical",
  "graduation",
  "heart",
  "coffee",
  "laptop",
  "wallet",
  "star",
  "sparkles",
] as const;
export type VacancyInfoIcon = (typeof VACANCY_INFO_ICONS)[number];

export const VACANCY_INFO_LIMITS = {
  groups: 4,
  items: 12,
  title: 80,
  text: 300,
  intro: 500,
} as const;

export interface VacancyInfoItem {
  icon: VacancyInfoIcon;
  /** "Офис", "График"... */
  title: string;
  text: string;
}

export interface VacancyInfoGroup {
  /** "Условия работы", "Что тебя ждет после испытательного срока"... */
  title: string;
  items: VacancyInfoItem[];
}

export interface VacancyInfo {
  show: boolean;
  intro: string;
  groups: VacancyInfoGroup[];
}

/** What the vacancies page shows: null when the block is switched off or has nothing in it. */
export function visibleVacancyInfo(info: VacancyInfo): VacancyInfo | null {
  const groups = info.groups.filter((group) => group.items.length > 0);
  if (!info.show || (!info.intro.trim() && groups.length === 0)) return null;
  return { ...info, groups };
}

/** The bank's vacancy poster, word for word. */
export const DEFAULT_VACANCY_INFO: VacancyInfo = {
  show: true,
  intro:
    "Сложные задачи, реальная поддержка коллег и постоянное развитие в нашем Банке — всё это ждет тебя в БНК!",
  groups: [
    {
      title: "Условия работы",
      items: [
        { icon: "map-pin", title: "Офис", text: "г. Алматы, ул. Ауэзова, 60 (уг. ул. Жамбыла)" },
        { icon: "building", title: "Формат", text: "офлайн (в уютном офисе в кругу команды)" },
        { icon: "clock", title: "График", text: "5/2, с 09:00 до 18:00 (обеденный перерыв с 12:00 до 13:00)" },
        { icon: "calendar", title: "Испытательный срок", text: "3 месяца" },
      ],
    },
    {
      title: "Что тебя ждет после испытательного срока",
      items: [
        { icon: "dumbbell", title: "Здоровье и спорт", text: "компенсация 50% стоимости абонемента на фитнес." },
        { icon: "languages", title: "Новые горизонты", text: "бесплатное изучение корейского языка." },
        { icon: "gift", title: "Забота в важные дни", text: "подарочный сертификат от Банка на твой день рождения." },
        {
          icon: "trophy",
          title: "Ценность лояльности",
          text: "программа долгосрочного поощрения за стаж работы (3, 5 и 10 лет).",
        },
        {
          icon: "medical",
          title: "Премиальная медицина",
          text: "через год работы — медицинское обслуживание в корейской клинике.",
        },
      ],
    },
  ],
};
