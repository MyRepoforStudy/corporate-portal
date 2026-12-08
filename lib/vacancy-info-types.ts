// The "work at BNK" block of the vacancies page: conditions and what comes after the probation period. Edited in
// Admin -> Вакансии (HR and admin) and stored in SiteSetting; until then the text of the bank's vacancy poster.
// No zod here, so the admin form in the browser can share it; the checks live in lib/vacancy-info.ts.

import { pickText, type Translations } from "@/lib/i18n/content";
import type { Locale } from "@/lib/i18n";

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
  /** title and text in Kazakh / Korean (optional; Russian where there is none) */
  translations?: Translations;
}

export interface VacancyInfoGroup {
  /** "Условия работы", "Что тебя ждет после испытательного срока"... */
  title: string;
  items: VacancyInfoItem[];
  /** title in Kazakh / Korean */
  translations?: Translations;
}

export interface VacancyInfo {
  show: boolean;
  intro: string;
  groups: VacancyInfoGroup[];
  /** intro in Kazakh / Korean */
  translations?: Translations;
}

/** What the vacancies page shows: null when the block is switched off or has nothing in it. */
export function visibleVacancyInfo(info: VacancyInfo): VacancyInfo | null {
  const groups = info.groups.filter((group) => group.items.length > 0);
  if (!info.show || (!info.intro.trim() && groups.length === 0)) return null;
  return { ...info, groups };
}

/** The block with its texts in the reader's language (Russian where HR has not translated). */
export function localizeVacancyInfo(info: VacancyInfo, locale: Locale): VacancyInfo {
  if (locale === "ru") return info;
  return {
    ...info,
    intro: pickText(info.translations, "intro", info.intro, locale),
    groups: info.groups.map((group) => ({
      ...group,
      title: pickText(group.translations, "title", group.title, locale),
      items: group.items.map((item) => ({
        ...item,
        title: pickText(item.translations, "title", item.title, locale),
        text: pickText(item.translations, "text", item.text, locale),
      })),
    })),
  };
}

/** The Kazakh and Korean versions of a default text (they too can be changed in the admin). */
const tr = (kk: Record<string, string>, ko: Record<string, string>): Translations => ({ kk, ko });

/** The bank's vacancy poster, word for word (Russian), with its Kazakh and Korean versions. */
export const DEFAULT_VACANCY_INFO: VacancyInfo = {
  show: true,
  intro:
    "Сложные задачи, реальная поддержка коллег и постоянное развитие в нашем Банке — всё это ждет тебя в БНК!",
  translations: tr(
    { intro: "Күрделі міндеттер, әріптестердің нақты қолдауы және Банкімізде үздіксіз даму — мұның бәрі сені БНК-да күтіп тұр!" },
    { intro: "도전적인 업무, 동료들의 든든한 지원, 그리고 우리 은행에서의 끊임없는 성장 — 이 모든 것이 BNK에서 당신을 기다립니다!" }
  ),
  groups: [
    {
      title: "Условия работы",
      translations: tr({ title: "Жұмыс шарттары" }, { title: "근무 조건" }),
      items: [
        {
          icon: "map-pin",
          title: "Офис",
          text: "г. Алматы, ул. Ауэзова, 60 (уг. ул. Жамбыла)",
          translations: tr(
            { title: "Кеңсе", text: "Алматы қ., Әуезов к-сі, 60 (Жамбыл к-сінің бұрышы)" },
            { title: "사무실", text: "알마티시 아우에조프 거리 60 (잠빌 거리 모퉁이)" }
          ),
        },
        {
          icon: "building",
          title: "Формат",
          text: "офлайн (в уютном офисе в кругу команды)",
          translations: tr(
            { title: "Формат", text: "офлайн (жайлы кеңседе, команда ортасында)" },
            { title: "근무 형태", text: "오프라인 (팀과 함께하는 쾌적한 사무실)" }
          ),
        },
        {
          icon: "clock",
          title: "График",
          text: "5/2, с 09:00 до 18:00 (обеденный перерыв с 12:00 до 13:00)",
          translations: tr(
            { title: "Кесте", text: "5/2, 09:00-ден 18:00-ге дейін (түскі үзіліс 12:00-ден 13:00-ге дейін)" },
            { title: "근무 시간", text: "주 5일, 09:00–18:00 (점심시간 12:00–13:00)" }
          ),
        },
        {
          icon: "calendar",
          title: "Испытательный срок",
          text: "3 месяца",
          translations: tr({ title: "Сынақ мерзімі", text: "3 ай" }, { title: "수습 기간", text: "3개월" }),
        },
      ],
    },
    {
      title: "Что тебя ждет после испытательного срока",
      translations: tr({ title: "Сынақ мерзімінен кейін сені не күтеді" }, { title: "수습 기간 이후 누릴 수 있는 혜택" }),
      items: [
        {
          icon: "dumbbell",
          title: "Здоровье и спорт",
          text: "компенсация 50% стоимости абонемента на фитнес.",
          translations: tr(
            { title: "Денсаулық және спорт", text: "фитнес абонементі құнының 50%-ын өтеу." },
            { title: "건강과 운동", text: "피트니스 이용권 비용의 50% 지원." }
          ),
        },
        {
          icon: "languages",
          title: "Новые горизонты",
          text: "бесплатное изучение корейского языка.",
          translations: tr(
            { title: "Жаңа көкжиектер", text: "корей тілін тегін үйрену." },
            { title: "새로운 시야", text: "한국어 무료 학습." }
          ),
        },
        {
          icon: "gift",
          title: "Забота в важные дни",
          text: "подарочный сертификат от Банка на твой день рождения.",
          translations: tr(
            { title: "Маңызды күндердегі қамқорлық", text: "туған күніңе Банктен сыйлық сертификаты." },
            { title: "특별한 날의 배려", text: "생일에 은행에서 드리는 상품권." }
          ),
        },
        {
          icon: "trophy",
          title: "Ценность лояльности",
          text: "программа долгосрочного поощрения за стаж работы (3, 5 и 10 лет).",
          translations: tr(
            { title: "Адалдықтың құндылығы", text: "еңбек өтілі үшін ұзақ мерзімді көтермелеу бағдарламасы (3, 5 және 10 жыл)." },
            { title: "장기 근속의 가치", text: "근속 기간에 따른 장기 포상 프로그램 (3년, 5년, 10년)." }
          ),
        },
        {
          icon: "medical",
          title: "Премиальная медицина",
          text: "через год работы — медицинское обслуживание в корейской клинике.",
          translations: tr(
            { title: "Премиум медицина", text: "бір жыл жұмыстан кейін — корей клиникасында медициналық қызмет көрсету." },
            { title: "프리미엄 의료 서비스", text: "근무 1년 후 — 한국 병원에서 의료 서비스 제공." }
          ),
        },
      ],
    },
  ],
};
