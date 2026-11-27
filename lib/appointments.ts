// "Кадровые назначения": which appointments the home page shows. Pure, `now` is a parameter so it can be tested.

/** An appointment stays on the home page for this many days, counting the day it takes effect. */
export const APPOINTMENT_DAYS_VISIBLE = 14;

/**
 * The range `[from, to)` of `appointedAt` shown at `now`: from today back `days - 1` days. An appointment dated in
 * the future (HR entered it in advance) waits until its day; after the days are over it leaves the home page but
 * stays in the admin. Same idea as the new employees (lib/new-hires.ts).
 */
export function getAppointmentWindow(
  now: Date = new Date(),
  days: number = APPOINTMENT_DAYS_VISIBLE
): { from: Date; to: Date } {
  const to = new Date(now);
  to.setHours(0, 0, 0, 0);
  to.setDate(to.getDate() + 1); // start of tomorrow (exclusive)
  const from = new Date(to);
  from.setDate(from.getDate() - days);
  return { from, to };
}

/** A date stored as 00:00 UTC of its day, as that same calendar day wherever the reader is. */
export function calendarDay(value: Date | string): Date {
  const date = new Date(value);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}
