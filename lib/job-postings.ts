// Which internal vacancies employees see, and the limits of an application. Pure (the browser uses it too).

/** Longest cover letter that goes into the e-mail to HR. */
export const COVER_LETTER_MAX = 3000;

/** 00:00 UTC of today: a deadline (stored as 00:00 UTC of its day) that is not before this is still open. */
export function startOfUtcDay(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Open and not past its deadline (applications are accepted until the end of the deadline day). */
export function isPostingOpen(
  posting: { isOpen: boolean; closesAt: Date | string | null },
  now: Date = new Date()
): boolean {
  if (!posting.isOpen) return false;
  if (!posting.closesAt) return true;
  return new Date(posting.closesAt).getTime() >= startOfUtcDay(now).getTime();
}
