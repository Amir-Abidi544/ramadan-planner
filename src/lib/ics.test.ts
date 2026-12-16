import { describe, expect, it } from 'vitest';
import { buildCalendar, escapeText, foldLine, isValidTime } from './ics';

const now = new Date(Date.UTC(2027, 0, 15, 9, 30, 0));
const input = {
  startDate: '2027-02-08',
  days: 30,
  planKey: 'abc123',
  now,
  reminders: [
    {
      id: 'checklist',
      time: '21:00',
      title: 'Ma checklist du jour',
      description: 'Ouvrir : https://x/fr/checklist/',
    },
    { id: 'tasbih', time: '17:05', title: 'Tasbih', description: 'Compteur, à la main; ou pas' },
  ],
};

describe('buildCalendar', () => {
  const ics = buildCalendar(input);
  const lines = ics.split('\r\n');

  it('is a valid calendar with CRLF line endings', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/\n/);
  });

  it('has one daily repeating event per reminder, in floating local time', () => {
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(2);
    expect(lines).toContain('DTSTART:20270208T210000');
    expect(lines).toContain('DTSTART:20270208T170500');
    expect(lines.filter((l) => l === 'RRULE:FREQ=DAILY;COUNT=30')).toHaveLength(2);
    expect(ics).not.toMatch(/TZID|DTSTART:\d{8}T\d{6}Z/);
  });

  it('notifies at the start of each event', () => {
    expect(lines.filter((l) => l === 'TRIGGER:PT0M')).toHaveLength(2);
    expect(lines.filter((l) => l === 'ACTION:DISPLAY')).toHaveLength(2);
  });

  it('uses stable UIDs per plan and reminder', () => {
    expect(lines).toContain('UID:abc123-checklist@ramadan-planner');
    expect(lines).toContain('UID:abc123-tasbih@ramadan-planner');
    expect(lines).toContain('DTSTAMP:20270115T093000Z');
  });

  it('escapes text', () => {
    expect(ics).toContain('DESCRIPTION:Compteur\\, à la main\\; ou pas');
  });

  it('repeats for another period length', () => {
    expect(buildCalendar({ ...input, days: 10 })).toContain('RRULE:FREQ=DAILY;COUNT=10');
  });

  it('rejects invalid input', () => {
    expect(() => buildCalendar({ ...input, startDate: '8/2/2027' })).toThrow(RangeError);
    expect(() => buildCalendar({ ...input, days: 0 })).toThrow(RangeError);
    expect(() =>
      buildCalendar({ ...input, reminders: [{ ...input.reminders[0]!, time: '25:00' }] }),
    ).toThrow(RangeError);
  });
});

describe('helpers', () => {
  it('validates times', () => {
    expect(isValidTime('00:00')).toBe(true);
    expect(isValidTime('23:59')).toBe(true);
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidTime('9:00')).toBe(false);
  });

  it('escapes backslashes, separators and newlines', () => {
    expect(escapeText('a\\b,c;d\ne')).toBe('a\\\\b\\,c\\;d\\ne');
  });

  it('folds long lines at 75 octets without splitting Arabic letters', () => {
    const line = `SUMMARY:${'تسبيح '.repeat(20)}`;
    const folded = foldLine(line);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    const enc = new TextEncoder();
    for (const p of parts) expect(enc.encode(p).length).toBeLessThanOrEqual(75);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(line);
    expect(foldLine('SHORT:1')).toBe('SHORT:1');
  });
});
