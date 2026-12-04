import { z } from "zod";
import { almatyDate } from "@/lib/tenure";

// Look of the portal that the administrator switches in Admin -> Оформление: the layers behind / over the pages
// (components/layout/portal-background.tsx, components/layout/new-year-hang.tsx) and the New Year set with its own
// period. Pure and database-free, so the admin page (browser) and the layout (server) share the same types,
// defaults and date rules.

/** The row of the SiteSetting table that holds these options. */
export const APPEARANCE_KEY = "appearance";

/** When the New Year set is shown: never, always, or every year between two calendar days (Almaty time). */
export type NewYearMode = "off" | "on" | "dates";

export interface NewYearDecor {
  mode: NewYearMode;
  /** First day of the period, "MM-DD" (e.g. "12-15"). */
  from: string;
  /** Last day of the period, "MM-DD"; may be earlier in the year than `from` - the period then runs over 1 January. */
  to: string;
  /** A string of lights hanging under the header. */
  garland: boolean;
  /** Tree ornaments hanging in the side margins (wide screens only). */
  baubles: boolean;
  /** Snowy spruces with small lights at the bottom of the page. */
  spruces: boolean;
  /** Colored lights on the Kok-Tobe tower (only when the tower itself is on). */
  towerLights: boolean;
  /** «С наступающим Новым годом!» on the banner of the home page. */
  greeting: boolean;
}

export interface Appearance {
  /** Soft colored glow that slowly drifts behind the cards. */
  glow: boolean;
  /** Silhouette of the Almaty mountains at the bottom of the page. */
  mountains: boolean;
  /** The Kok-Tobe TV tower on its hill, bottom left. */
  tower: boolean;
  /** Falling snow over the page (winter, New Year). */
  snow: boolean;
  newYear: NewYearDecor;
}

/** What everybody sees until the administrator saves something else. */
export const DEFAULT_APPEARANCE: Appearance = {
  glow: true,
  mountains: true,
  tower: true,
  snow: false,
  newYear: {
    mode: "dates",
    from: "12-15",
    to: "01-10",
    garland: true,
    baubles: true,
    spruces: true,
    towerLights: true,
    greeting: true,
  },
};

/** Days in each month of a leap year: the period repeats every year, so 29 February is a valid day. */
export const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** "MM-DD" of a real calendar day (29 February counts: the period repeats every year). */
const monthDay = z
  .string()
  .regex(/^\d{2}-\d{2}$/, "Дата должна быть в виде ММ-ДД")
  .refine((value) => {
    const [month, day] = value.split("-").map(Number);
    return month >= 1 && month <= 12 && day >= 1 && day <= DAYS_IN_MONTH[month - 1];
  }, "Такого дня нет в календаре");

/** What the admin form sends: every option must be present and valid. */
export const appearanceInputSchema = z.object({
  glow: z.boolean(),
  mountains: z.boolean(),
  tower: z.boolean(),
  snow: z.boolean(),
  newYear: z.object({
    mode: z.enum(["off", "on", "dates"]),
    from: monthDay,
    to: monthDay,
    garland: z.boolean(),
    baubles: z.boolean(),
    spruces: z.boolean(),
    towerLights: z.boolean(),
    greeting: z.boolean(),
  }),
});

// Reading is forgiving: a missing or broken field falls back to its default instead of breaking every page
// (rows saved before a field existed simply get its default).
const NY = DEFAULT_APPEARANCE.newYear;
const storedNewYear = z.object({
  mode: z.enum(["off", "on", "dates"]).catch(NY.mode),
  from: monthDay.catch(NY.from),
  to: monthDay.catch(NY.to),
  garland: z.boolean().catch(NY.garland),
  baubles: z.boolean().catch(NY.baubles),
  spruces: z.boolean().catch(NY.spruces),
  towerLights: z.boolean().catch(NY.towerLights),
  greeting: z.boolean().catch(NY.greeting),
});

const stored = z.object({
  glow: z.boolean().catch(DEFAULT_APPEARANCE.glow),
  mountains: z.boolean().catch(DEFAULT_APPEARANCE.mountains),
  tower: z.boolean().catch(DEFAULT_APPEARANCE.tower),
  snow: z.boolean().catch(DEFAULT_APPEARANCE.snow),
  newYear: z.preprocess(
    (value) => (typeof value === "object" && value !== null && !Array.isArray(value) ? value : {}),
    storedNewYear
  ),
});

/** The stored JSON (anything) -> valid options; unknown keys are dropped, missing or wrong ones get the defaults. */
export function parseAppearance(value: unknown): Appearance {
  const object = typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
  return stored.parse(object);
}

// --- the New Year period ------------------------------------------------------------------------

const toNumber = (md: string) => {
  const [month, day] = md.split("-").map(Number);
  return month * 100 + day;
};

/** Is the New Year set shown on this day (Almaty)? The period may run over 1 January (from 12-15 to 01-10). */
export function isNewYearOn(decor: NewYearDecor, now: Date = new Date()): boolean {
  if (decor.mode === "off") return false;
  if (decor.mode === "on") return true;
  const [, month, day] = almatyDate(now);
  const today = month * 100 + day;
  const from = toNumber(decor.from);
  const to = toNumber(decor.to);
  return from <= to ? today >= from && today <= to : today >= from || today <= to;
}

/** The layers to draw, all settled: the New Year ones are already checked against the period. */
export interface PortalLayers {
  glow: boolean;
  mountains: boolean;
  tower: boolean;
  snow: boolean;
  towerLights: boolean;
  garland: boolean;
  baubles: boolean;
  spruces: boolean;
}

/**
 * Appearance -> what is drawn today. `preview` (the admin page) shows the New Year set whenever it is not switched
 * off, so the administrator sees it before the period starts.
 */
export function resolveLayers(value: Appearance, now: Date = new Date(), preview = false): PortalLayers {
  const ny = preview ? value.newYear.mode !== "off" : isNewYearOn(value.newYear, now);
  return {
    glow: value.glow,
    mountains: value.mountains,
    tower: value.tower,
    snow: value.snow,
    towerLights: ny && value.tower && value.newYear.towerLights,
    garland: ny && value.newYear.garland,
    baubles: ny && value.newYear.baubles,
    spruces: ny && value.newYear.spruces,
  };
}

/**
 * The greeting of the home page, or null. From July to December it wishes a happy coming year, from January on
 * it congratulates on the year that has begun.
 */
export function newYearGreeting(
  value: Appearance,
  now: Date = new Date()
): { kind: "upcoming" | "happy"; year: number } | null {
  if (!value.newYear.greeting || !isNewYearOn(value.newYear, now)) return null;
  const [year, month] = almatyDate(now);
  return month >= 7 ? { kind: "upcoming", year: year + 1 } : { kind: "happy", year };
}

// --- texts for people ----------------------------------------------------------------------------

/** Month names as they go after a day number: "15 декабря". */
export const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

/** "12-15" -> "15 декабря". */
export function formatMonthDay(md: string): string {
  const [month, day] = md.split("-").map(Number);
  return `${day} ${MONTHS_GENITIVE[month - 1] ?? ""}`;
}

/** A short text for the audit log: "свечение: вкл, горы: вкл, ..., Новый год: с 15 декабря по 10 января (гирлянда, ...)". */
export function describeAppearance(value: Appearance): string {
  const state = (on: boolean) => (on ? "вкл" : "выкл");
  const ny = value.newYear;
  const items = [
    ny.garland && "гирлянда",
    ny.baubles && "шары",
    ny.spruces && "ели",
    ny.towerLights && "подсветка башни",
    ny.greeting && "поздравление",
  ].filter(Boolean);
  const period =
    ny.mode === "off" ? "выкл" : ny.mode === "on" ? "вкл" : `с ${formatMonthDay(ny.from)} по ${formatMonthDay(ny.to)}`;
  const set = ny.mode === "off" ? "" : ` (${items.length ? items.join(", ") : "ничего не выбрано"})`;
  return (
    `свечение: ${state(value.glow)}, горы: ${state(value.mountains)}, телебашня: ${state(value.tower)}, ` +
    `снег: ${state(value.snow)}, Новый год: ${period}${set}`
  );
}
