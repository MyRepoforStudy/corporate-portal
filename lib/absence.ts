// Whether an employee is away right now and why (vacation, sick leave, maternity leave) - for the look of the
// org-structure card and the employee popup. One window per employee (Employee.vacationStart..vacationEnd, set
// by HR) plus its type. Pure: no database, `now` is a parameter so it can be tested on fixed dates.

export type AbsenceKind = "VACATION" | "SICK_LEAVE" | "MATERNITY";

export const ABSENCE_KINDS: AbsenceKind[] = ["VACATION", "SICK_LEAVE", "MATERNITY"];

export interface AbsenceWindow {
  vacationStart?: Date | string | null;
  vacationEnd?: Date | string | null;
  absenceType?: AbsenceKind | null;
}

export interface CurrentAbsence {
  type: AbsenceKind;
  /** Last day of the absence; null = until further notice. */
  until: Date | null;
}

const toDate = (value: Date | string | null | undefined): Date | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** A calendar day as a number (20261128), in the time zone of whoever looks at the page. */
const dayOf = (date: Date) => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();

/**
 * The absence that covers today, or null. Both days of the window count (the employee is still away on the last
 * day). A window without an end lasts until HR clears it; a window without a start covers everything up to its end.
 */
export function currentAbsence(window: AbsenceWindow, now: Date = new Date()): CurrentAbsence | null {
  const start = toDate(window.vacationStart);
  const end = toDate(window.vacationEnd);
  if (!start && !end) return null;

  const today = dayOf(now);
  if (start && dayOf(start) > today) return null;
  if (end && dayOf(end) < today) return null;

  return { type: window.absenceType ?? "VACATION", until: end };
}
