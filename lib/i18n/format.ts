import type { Locale } from "./index";

// Parameterized strings live here as plain functions rather than as values
// inside the dictionary objects. Dictionaries get passed as props from
// Server Components into Client Components, and React Server Components
// cannot serialize functions across that boundary - only plain data.
// These functions are imported directly wherever needed instead.

/** A dictionary text with its {placeholders} filled in: fill("Удалить «{name}»?", { name }) . */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** A date in figures: 01.12.2026 (Russian, Kazakh) or 2026. 12. 01. (Korean). */
export function formatDateShort(date: Date | string, locale: Locale): string {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return locale === "ko" ? `${year}. ${month}. ${day}.` : `${day}.${month}.${year}`;
}

export function formatWelcome(name: string, locale: Locale): string {
  switch (locale) {
    case "ko":
      return `${name}님, 환영합니다`;
    case "kk":
      return `Қош келдіңіз, ${name}`;
    default:
      return `Добро пожаловать, ${name}`;
  }
}

export function formatEmployeesCount(n: number, locale: Locale): string {
  switch (locale) {
    case "ko":
      return `${n}명`;
    case "kk":
      return `${n} қызметкер`;
    default:
      return `${n} сотр.`;
  }
}

export function formatBookingsCount(n: number, locale: Locale): string {
  switch (locale) {
    case "ko":
      return n > 0 ? `예약 ${n}건` : "예약 없음";
    case "kk":
      return n > 0 ? `${n} брондау` : "бос";
    default:
      return n > 0 ? `${n} бронь(ей)` : "свободно";
  }
}

export function formatFloor(n: number, locale: Locale): string {
  switch (locale) {
    case "ko":
      return `${n}층`;
    case "kk":
      return `${n}-қабат`;
    default:
      return `${n} этаж`;
  }
}

export function formatPageOf(page: number, totalPages: number, locale: Locale): string {
  switch (locale) {
    case "ko":
      return `${totalPages}쪽 중 ${page}쪽`;
    case "kk":
      return `${totalPages} беттің ${page}-беті`;
    default:
      return `Стр. ${page} из ${totalPages}`;
  }
}

export function formatCapacity(n: number, locale: Locale): string {
  switch (locale) {
    case "ko":
      return `최대 ${n}명`;
    case "kk":
      return `${n} адамға дейін`;
    default:
      return `до ${n} чел.`;
  }
}

/** The size of a file: "820 КБ", "2,4 МБ", "15 МБ" (the same units in Kazakh); "820KB", "2.4MB" in Korean. */
export function formatFileSize(bytes: number, locale: Locale): string {
  const megabytes = bytes / (1024 * 1024);
  const [value, unit, unitKo] =
    megabytes >= 1 ? [megabytes, "МБ", "MB"] : [Math.max(bytes / 1024, 1), "КБ", "KB"];
  const text = value >= 10 ? String(Math.round(value)) : String(Math.round(value * 10) / 10);
  return locale === "ko" ? `${text}${unitKo}` : `${text.replace(".", ",")} ${unit}`;
}

function pluralRu(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/**
 * The form that goes with a number, from dictionary forms [one, few, many]: "сотрудник" / "сотрудника" /
 * "сотрудников" for 1 / 3 / 5. Kazakh and Korean words do not change after a number, so there the first form is used.
 */
export function pluralWord(n: number, forms: string[], locale: Locale): string {
  return locale === "ru" ? pluralRu(n, forms[0], forms[1], forms[2]) : forms[0];
}

/** The same with "{n}" in the forms: "24 сотрудника", "24 қызметкер", "직원 24명". */
export function formatCount(n: number, forms: string[], locale: Locale): string {
  return pluralWord(n, forms, locale).replace("{n}", String(n));
}

/** Time in the bank: "4 года 8 месяцев", "1 год", "11 месяцев", "меньше месяца"; "4 жыл 8 ай"; "4년 8개월". */
export function formatTenure(years: number, months: number, locale: Locale): string {
  if (years <= 0 && months <= 0) {
    return locale === "ko" ? "1개월 미만" : locale === "kk" ? "бір айдан аз" : "меньше месяца";
  }
  const parts =
    locale === "ko"
      ? [years > 0 && `${years}년`, months > 0 && `${months}개월`]
      : locale === "kk"
        ? [years > 0 && `${years} жыл`, months > 0 && `${months} ай`]
        : [
            years > 0 && `${years} ${pluralRu(years, "год", "года", "лет")}`,
            months > 0 && `${months} ${pluralRu(months, "месяц", "месяца", "месяцев")}`,
          ];
  return parts.filter(Boolean).join(" ");
}

// Hand-rolled instead of Intl.DateTimeFormat(locale, { month: "long" }) -
// kk-KZ has sparse CLDR coverage in some JS engines and silently falls back
// to a garbled format instead of throwing, so there's no reliable way to
// detect the failure at runtime. Static tables give the same correct output
// everywhere regardless of the runtime's ICU data.
const MONTH_LONG: Record<Locale, string[]> = {
  ru: [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря",
  ],
  kk: [
    "қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым",
    "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан",
  ],
  ko: [
    "1월", "2월", "3월", "4월", "5월", "6월",
    "7월", "8월", "9월", "10월", "11월", "12월",
  ],
};

// Kazakh months in the dative case: the form a date takes before "дейін" (until).
const KK_MONTH_DATIVE = [
  "қаңтарға", "ақпанға", "наурызға", "сәуірге", "мамырға", "маусымға",
  "шілдеге", "тамызға", "қыркүйекке", "қазанға", "қарашаға", "желтоқсанға",
];

/** A date followed by "until" in the phrase ("до 28 ноября", "28 қарашаға дейін", "11월 28일까지"). */
export function formatDateUntil(date: Date | string, locale: Locale, withYear = false): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const text = formatDateLong(d, locale, withYear);
  if (locale !== "kk") return text;
  const month = MONTH_LONG.kk[d.getMonth()];
  return text.endsWith(month) ? text.slice(0, -month.length) + KK_MONTH_DATIVE[d.getMonth()] : text;
}

/** The month names as a day-and-month picker lists them: "января" / "қаңтар" / "1월". */
export function monthNames(locale: Locale): string[] {
  return MONTH_LONG[locale];
}

/**
 * A day of the year without its year ("12-15") in words: "15 декабря", "15 желтоқсан", "12월 15일".
 * With `until` it takes the form that goes before "until" (formatDateUntil).
 */
export function formatMonthDayKey(md: string, locale: Locale, until = false): string {
  const [month, day] = md.split("-").map(Number);
  const date = new Date(2000, month - 1, day); // 2000 is a leap year: 29 February exists
  return until ? formatDateUntil(date, locale) : formatDateLong(date, locale);
}

const ALMATY_PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Almaty",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * A date and time on the bank's clock (Almaty), whatever the time zone of the server:
 * "4 декабря 2026 г., 14:05", "2026 ж. 4 желтоқсан, 14:05", "2026년 12월 4일 14:05".
 */
export function formatDateTimeAlmaty(date: Date | string, locale: Locale): string {
  const parts = almatyParts(date);
  const day = formatDateLong(new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day)), locale, true);
  const time = `${parts.hour}:${parts.minute}`;
  return locale === "ko" ? `${day} ${time}` : `${day}, ${time}`;
}

/** The day on the bank's clock (Almaty) with its year: "4 декабря 2026 г.", "2026 ж. 4 желтоқсан", "2026년 12월 4일". */
export function formatDateAlmaty(date: Date | string, locale: Locale): string {
  const parts = almatyParts(date);
  return formatDateLong(new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day)), locale, true);
}

function almatyParts(date: Date | string): Record<string, string> {
  const parts: Record<string, string> = {};
  for (const part of ALMATY_PARTS.formatToParts(new Date(date))) parts[part.type] = part.value;
  return parts;
}

export function formatDateLong(date: Date | string, locale: Locale, withYear = false): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const day = d.getDate();
  const month = MONTH_LONG[locale][d.getMonth()];
  const year = d.getFullYear();

  if (locale === "ko") {
    const base = `${month} ${day}일`;
    return withYear ? `${year}년 ${base}` : base;
  }
  if (locale === "kk") {
    return withYear ? `${year} ж. ${day} ${month}` : `${day} ${month}`;
  }
  return withYear ? `${day} ${month} ${year} г.` : `${day} ${month}`;
}
