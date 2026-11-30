// Local calendar days as "YYYY-MM-DD" strings (spec section 6, "Day").
// Day arithmetic runs on UTC midnights, so a DST shift can never move a date.
// Only `dayOf` reads a local clock value, and it takes the Date as an argument.

/** A real calendar date, "YYYY-MM-DD". */
export type Day = string;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MS_PER_DAY = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

function toUtcMs(d: Day): number {
  const [y, m, day] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, day);
}

function fromUtcMs(ms: number): Day {
  const d = new Date(ms);
  return `${String(d.getUTCFullYear()).padStart(4, "0")}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** True only for a "YYYY-MM-DD" string that is a real calendar date (so "2026-02-30" is false). */
export function isDay(v: unknown): v is Day {
  return typeof v === "string" && DAY_RE.test(v) && fromUtcMs(toUtcMs(v)) === v;
}

/** The local calendar day of `date`. */
export function dayOf(date: Date): Day {
  return `${String(date.getFullYear()).padStart(4, "0")}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `d` moved by `n` calendar days (n may be negative). */
export function addDays(d: Day, n: number): Day {
  return fromUtcMs(toUtcMs(d) + n * MS_PER_DAY);
}

/** 0 = Sunday ... 6 = Saturday. */
export function weekday(d: Day): number {
  return new Date(toUtcMs(d)).getUTCDay();
}

/** Whole days from `a` to `b` (negative when `b` is before `a`). */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / MS_PER_DAY);
}

/** Monday to Saturday. Sunday is a rest day. */
export function isStudyDay(d: Day): boolean {
  return weekday(d) !== 0;
}
