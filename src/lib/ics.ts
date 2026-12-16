/**
 * Calendar reminders as an iCalendar (.ics) file, built entirely in the browser.
 * The person's own calendar app shows the notifications: no server, no account,
 * and the site never knows when or whether they open it.
 */

export interface Reminder {
  /** Stable id, used in the event UID so re-importing updates instead of duplicating. */
  id: string;
  /** "HH:MM", local time. */
  time: string;
  title: string;
  description: string;
}

export interface CalendarInput {
  /** First day, "YYYY-MM-DD". */
  startDate: string;
  /** Number of days the reminders repeat (one per day). */
  days: number;
  reminders: readonly Reminder[];
  /** Distinguishes plans, so two plans do not overwrite each other's events. */
  planKey: string;
  /** DTSTAMP, injectable for tests. */
  now?: Date;
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidTime(value: string): boolean {
  return TIME_RE.test(value);
}

/** RFC 5545 text escaping. */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Folds a content line at 75 octets (UTF-8), never splitting a character. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (size + bytes > limit) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += ch;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

function utcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

export function buildCalendar(input: CalendarInput): string {
  const { startDate, days, reminders, planKey } = input;
  if (!DATE_RE.test(startDate)) throw new RangeError(`Invalid date: ${startDate}`);
  if (!Number.isInteger(days) || days < 1 || days > 366)
    throw new RangeError(`Invalid days: ${days}`);
  const stamp = utcStamp(input.now ?? new Date());
  const date = startDate.replace(/-/g, '');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ramadan Planner//Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];
  for (const r of reminders) {
    if (!isValidTime(r.time)) throw new RangeError(`Invalid time: ${r.time}`);
    const time = r.time.replace(':', '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${planKey}-${r.id}@ramadan-planner`,
      `DTSTAMP:${stamp}`,
      // Floating local time (no time zone): the reminder follows the phone's own clock.
      `DTSTART:${date}T${time}00`,
      'DURATION:PT15M',
      `RRULE:FREQ=DAILY;COUNT=${days}`,
      `SUMMARY:${escapeText(r.title)}`,
      `DESCRIPTION:${escapeText(r.description)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(r.title)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
