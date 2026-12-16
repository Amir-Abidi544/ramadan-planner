import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  isValidISODate,
  localTodayISO,
  parseISODate,
  ramadanCalendar,
  ramadanDayFor,
  weekday,
} from './dates';

describe('parseISODate / isValidISODate', () => {
  it.each(['2027-02-08', '2028-02-29', '2000-02-29', '2030-12-31'])('accepts %s', (v) => {
    expect(isValidISODate(v)).toBe(true);
  });

  it.each([
    '',
    '2027-2-8',
    '08/02/2027',
    '2027-02-30',
    '2027-13-01',
    '2027-00-10',
    '2027-02-29', // not a leap year
    '1900-02-29', // not a leap year (century rule)
    '2027-02-08T00:00',
    'abcd-ef-gh',
  ])('rejects %j', (v) => {
    expect(isValidISODate(v)).toBe(false);
    expect(parseISODate(v)).toBeNull();
  });
});

describe('addDays / daysBetween', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2027-01-31', 1)).toBe('2027-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('handles leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
  });

  it('is not affected by daylight saving changes (Europe switches end of March)', () => {
    expect(addDays('2027-03-20', 29)).toBe('2027-04-18');
    expect(daysBetween('2027-03-20', '2027-04-18')).toBe(29);
  });

  it('throws on invalid dates', () => {
    expect(() => addDays('2027-02-30', 1)).toThrow(RangeError);
    expect(() => daysBetween('x', '2027-01-01')).toThrow(RangeError);
  });
});

describe('ramadanCalendar', () => {
  it('returns 30 consecutive days starting on the given date', () => {
    const cal = ramadanCalendar('2027-02-08');
    expect(cal).toHaveLength(30);
    expect(cal[0]).toEqual({ day: 1, date: '2027-02-08' });
    expect(cal[20]).toEqual({ day: 21, date: '2027-02-28' });
    expect(cal[21]).toEqual({ day: 22, date: '2027-03-01' });
    expect(cal[29]).toEqual({ day: 30, date: '2027-03-09' });
  });

  it('includes 29 February in a leap year', () => {
    const cal = ramadanCalendar('2028-02-10');
    expect(cal[19]?.date).toBe('2028-02-29');
    expect(cal[20]?.date).toBe('2028-03-01');
    expect(cal[29]?.date).toBe('2028-03-10');
  });

  it('spans a year boundary', () => {
    const cal = ramadanCalendar('2031-12-20');
    expect(cal[11]?.date).toBe('2031-12-31');
    expect(cal[12]?.date).toBe('2032-01-01');
  });

  it('throws on an invalid start date', () => {
    expect(() => ramadanCalendar('2027-02-31')).toThrow(RangeError);
  });
});

describe('ramadanDayFor', () => {
  it('maps a date to its day of Ramadan', () => {
    expect(ramadanDayFor('2027-02-08', '2027-02-08')).toBe(1);
    expect(ramadanDayFor('2027-02-08', '2027-03-09')).toBe(30);
  });

  it('returns null outside the month', () => {
    expect(ramadanDayFor('2027-02-08', '2027-02-07')).toBeNull();
    expect(ramadanDayFor('2027-02-08', '2027-03-10')).toBeNull();
  });
});

describe('localTodayISO / weekday', () => {
  it('formats the local calendar date', () => {
    expect(localTodayISO(new Date(2027, 1, 8, 23, 59))).toBe('2027-02-08');
    expect(localTodayISO(new Date(2027, 1, 8, 0, 1))).toBe('2027-02-08');
  });

  it('computes the weekday', () => {
    expect(weekday('2027-02-08')).toBe(1); // Monday
    expect(weekday('2027-02-07')).toBe(0); // Sunday
  });
});
