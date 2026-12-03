/**
 * Whole years and months from the hire date to today in Almaty (dates are kept at 00:00 UTC). Plain date math with
 * no server imports, so the profile page and the side panel of the org chart (a client component) share it.
 */
export function tenureSince(hireDate: Date | string, now: Date = new Date()): { years: number; months: number } {
  const hired = new Date(hireDate);
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" })
    .format(now)
    .split("-")
    .map(Number);
  let months = (year - hired.getUTCFullYear()) * 12 + (month - 1 - hired.getUTCMonth());
  if (day < hired.getUTCDate()) months -= 1;
  months = Math.max(0, months);
  return { years: Math.floor(months / 12), months: months % 12 };
}
