const DAY_MS = 86_400_000;

/** Today's calendar date in Almaty as [year, month 1-12, day]. */
export function almatyDate(now: Date = new Date()): [number, number, number] {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" })
    .format(now)
    .split("-")
    .map(Number);
  return [year, month, day];
}

/**
 * Today in Almaty as 00:00 UTC of that date - the way the portal stores calendar days (hire dates, vacancy
 * deadlines), so the two can be compared directly.
 */
export function almatyToday(now: Date = new Date()): number {
  const [year, month, day] = almatyDate(now);
  return Date.UTC(year, month - 1, day);
}

/**
 * Whole years and months from the hire date to today in Almaty (dates are kept at 00:00 UTC). Plain date math with
 * no server imports, so the profile page and the side panel of the org chart (a client component) share it.
 */
export function tenureSince(hireDate: Date | string, now: Date = new Date()): { years: number; months: number } {
  const hired = new Date(hireDate);
  const [year, month, day] = almatyDate(now);
  let months = (year - hired.getUTCFullYear()) * 12 + (month - 1 - hired.getUTCMonth());
  if (day < hired.getUTCDate()) months -= 1;
  months = Math.max(0, months);
  return { years: Math.floor(months / 12), months: months % 12 };
}

/** Days from the hire date to today in Almaty: 0 on the first working day, negative before it. */
export function daysSince(hireDate: Date | string, now: Date = new Date()): number {
  const hired = new Date(hireDate);
  const start = Date.UTC(hired.getUTCFullYear(), hired.getUTCMonth(), hired.getUTCDate());
  return Math.round((almatyToday(now) - start) / DAY_MS);
}

/** Days from today in Almaty to a calendar day stored at 00:00 UTC: 0 = it is today, negative = already past. */
export function daysUntil(day: Date | string, now: Date = new Date()): number {
  const d = new Date(day);
  const target = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.round((target - almatyToday(now)) / DAY_MS);
}
