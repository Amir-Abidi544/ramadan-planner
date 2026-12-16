/**
 * Date helpers working on calendar dates only ("YYYY-MM-DD"), never on times,
 * so results do not depend on the user's time zone or on daylight saving changes.
 * Internally dates are handled as UTC midnight.
 */

export type ISODate = string;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export const RAMADAN_DAYS = 30;

/** Returns a UTC timestamp for a valid "YYYY-MM-DD" date, or null. */
export function parseISODate(value: string): number | null {
  const m = ISO_RE.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ts = Date.UTC(y, mo - 1, d);
  const check = new Date(ts);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return ts;
}

export function isValidISODate(value: string): boolean {
  return parseISODate(value) !== null;
}

function toISO(ts: number): ISODate {
  const d = new Date(ts);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(iso: ISODate, days: number): ISODate {
  const ts = parseISODate(iso);
  if (ts === null) throw new RangeError(`Invalid date: ${iso}`);
  return toISO(ts + days * DAY_MS);
}

/** Whole days from `a` to `b` (negative if b is before a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  const ta = parseISODate(a);
  const tb = parseISODate(b);
  if (ta === null || tb === null) throw new RangeError(`Invalid date: ${a} / ${b}`);
  return Math.round((tb - ta) / DAY_MS);
}

export interface CalendarDay {
  /** 1-based day of Ramadan. */
  day: number;
  date: ISODate;
}

/** The Gregorian date of each day of Ramadan, starting at `start` (day 1). */
export function ramadanCalendar(start: ISODate, length: number = RAMADAN_DAYS): CalendarDay[] {
  if (parseISODate(start) === null) throw new RangeError(`Invalid date: ${start}`);
  return Array.from({ length }, (_, i) => ({ day: i + 1, date: addDays(start, i) }));
}

/** Day of Ramadan (1..length) for `today`, or null when outside the month. */
export function ramadanDayFor(
  start: ISODate,
  today: ISODate,
  length: number = RAMADAN_DAYS,
): number | null {
  const diff = daysBetween(start, today);
  return diff >= 0 && diff < length ? diff + 1 : null;
}

/** Today's calendar date in the user's local time zone. */
export function localTodayISO(now: Date = new Date()): ISODate {
  const y = String(now.getFullYear()).padStart(4, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Day of the week (0 = Sunday) of a calendar date. */
export function weekday(iso: ISODate): number {
  const ts = parseISODate(iso);
  if (ts === null) throw new RangeError(`Invalid date: ${iso}`);
  return new Date(ts).getUTCDay();
}
