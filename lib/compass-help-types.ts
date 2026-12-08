// "Тебе помогут" (Compass page): the shape of the setting and its limits, shared by the admin form in the browser and
// the server. No zod here, so the browser bundle stays small; the checks live in lib/compass-help.ts.

import type { Translations } from "@/lib/i18n/content";

export const COMPASS_HELP_KEY = "compass-help";
export const HELP_CARDS_MAX = 9;
export const HELP_TITLE_MAX = 60;
export const HELP_TEXT_MAX = 300;
export const HELP_PHONE_MAX = 40;

export interface HelpCardSetting {
  /** "HR", "IT Support", "Бухгалтерия"... */
  title: string;
  /** Someone from the directory: name, position, "Написать" to their e-mail. */
  employeeId: string | null;
  /** Free text: "Отдел кадров, 3 этаж, каб. 305". */
  text: string | null;
  email: string | null;
  phone: string | null;
  /** The title and the text in Kazakh / Korean (optional; Russian is shown where there is none). */
  translations?: Translations;
}

export interface CompassHelpSettings {
  cards: HelpCardSetting[];
  /** The automatic "Ваш руководитель" card after the others. */
  showManager: boolean;
}

/** A phone number for a tel: link: digits and a leading plus; null when there are no digits. */
export function telHref(phone: string): string | null {
  const digits = phone.trim().replace(/(?!^\+)[^\d]/g, "");
  return /\d/.test(digits) ? `tel:${digits}` : null;
}
