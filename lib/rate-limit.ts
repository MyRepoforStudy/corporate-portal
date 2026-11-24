// A small in-memory limit on how often one user may do something (send a resume, a suggestion).
// Kept in the memory of the running server only: nothing is written anywhere, and a restart forgets it.

const hits = new Map<string, number[]>();

/** True when the action is allowed (and counts it); false when `limit` actions already happened within `windowMs`. */
export function allowAction(key: string, limit: number, windowMs: number, now: number = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}
