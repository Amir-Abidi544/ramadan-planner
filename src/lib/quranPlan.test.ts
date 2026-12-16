import { describe, expect, it } from 'vitest';
import { QURAN_PAGES, computeQuranPlan, pagesPerDay, splitPerPrayer } from './quranPlan';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('pagesPerDay', () => {
  it.each([
    // khatmas, buffer, expected = ceil(604 * k / (30 - buffer))
    [1, 0, 21], // 604 / 30 = 20.13
    [2, 0, 41], // 1208 / 30 = 40.27
    [3, 0, 61], // 1812 / 30 = 60.4
    [1, 3, 23], // 604 / 27 = 22.37
    [2, 3, 45], // 1208 / 27 = 44.74
    [3, 3, 68], // 1812 / 27 = 67.11
    [1, 7, 27], // 604 / 23 = 26.26
    [3, 7, 79], // 1812 / 23 = 78.78
  ])('%i khatma(s), %i buffer day(s) -> %i pages/day', (k, b, expected) => {
    expect(pagesPerDay(k, b)).toBe(expected);
    expect(pagesPerDay(k, b)).toBe(Math.ceil((604 * k) / (30 - b)));
  });

  it('handles an exact division (604 pages over 4 days... of a 4-day month)', () => {
    expect(pagesPerDay(1, 0, 4)).toBe(151);
  });

  it.each([
    [0, 0],
    [4, 0],
    [1.5, 0],
    [1, -1],
    [1, 8],
    [1, 0.5],
    [Number.NaN, 0],
  ])('rejects invalid input khatmas=%s buffer=%s', (k, b) => {
    expect(() => pagesPerDay(k, b)).toThrow(RangeError);
  });

  it('rejects a buffer that leaves no reading day', () => {
    expect(() => pagesPerDay(1, 3, 3)).toThrow(RangeError);
  });
});

describe('splitPerPrayer', () => {
  it.each([
    [21, [5, 4, 4, 4, 4]],
    [41, [9, 8, 8, 8, 8]],
    [61, [13, 12, 12, 12, 12]],
    [20, [4, 4, 4, 4, 4]],
    [3, [1, 1, 1, 0, 0]],
    [0, [0, 0, 0, 0, 0]],
  ])('%i pages -> %j', (pages, expected) => {
    expect(splitPerPrayer(pages)).toEqual(expected);
  });

  it('always sums to the input and never exceeds ceil(pages / 5)', () => {
    for (let p = 0; p <= 200; p++) {
      const parts = splitPerPrayer(p);
      expect(parts).toHaveLength(5);
      expect(sum(parts)).toBe(p);
      expect(Math.max(...parts)).toBe(Math.ceil(p / 5));
      expect(Math.min(...parts)).toBeGreaterThanOrEqual(0);
    }
  });

  it('rejects negative or fractional pages', () => {
    expect(() => splitPerPrayer(-1)).toThrow(RangeError);
    expect(() => splitPerPrayer(2.5)).toThrow(RangeError);
  });
});

describe('computeQuranPlan', () => {
  const cases: Array<[number, number]> = [];
  for (const k of [1, 2, 3]) for (const b of [0, 1, 3, 5, 7]) cases.push([k, b]);

  it.each(cases)('%i khatma(s) with %i buffer day(s) reads exactly 604 * k pages', (k, b) => {
    const plan = computeQuranPlan({ khatmas: k, bufferDays: b });
    expect(plan.days).toHaveLength(30);
    expect(plan.availableDays).toBe(30 - b);
    expect(plan.totalPages).toBe(QURAN_PAGES * k);
    expect(sum(plan.days.map((d) => d.pages))).toBe(QURAN_PAGES * k);

    for (const d of plan.days) {
      expect(sum(d.perPrayer)).toBe(d.pages);
      expect(d.pages).toBeLessThanOrEqual(plan.pagesPerDay);
      expect(sum(d.segments.map((s) => s.to - s.from + 1))).toBe(d.pages);
    }
    // Buffer days are the last `b` days and contain no reading.
    const buffers = plan.days.filter((d) => d.isBuffer);
    expect(buffers.map((d) => d.day)).toEqual(Array.from({ length: b }, (_, i) => 30 - b + i + 1));
    expect(buffers.every((d) => d.pages === 0 && d.segments.length === 0)).toBe(true);
  });

  it('builds a continuous page sequence covering every page of every khatma once', () => {
    const plan = computeQuranPlan({ khatmas: 3, bufferDays: 2 });
    const seen: string[] = [];
    for (const d of plan.days)
      for (const s of d.segments)
        for (let p = s.from; p <= s.to; p++) seen.push(`${s.khatma}:${p}`);
    const expected: string[] = [];
    for (let k = 1; k <= 3; k++) for (let p = 1; p <= 604; p++) expected.push(`${k}:${p}`);
    expect(seen).toEqual(expected);
  });

  it('1 khatma, no buffer: 29 days of 21 pages... except the shorter final days', () => {
    const plan = computeQuranPlan({ khatmas: 1, bufferDays: 0 });
    expect(plan.pagesPerDay).toBe(21);
    expect(plan.perPrayer).toEqual([5, 4, 4, 4, 4]);
    expect(plan.days[0]?.segments).toEqual([{ khatma: 1, from: 1, to: 21 }]);
    // 28 * 21 = 588, so day 29 reads the last 16 pages and day 30 has nothing left.
    expect(plan.days[28]?.pages).toBe(16);
    expect(plan.days[28]?.segments).toEqual([{ khatma: 1, from: 589, to: 604 }]);
    expect(plan.days[29]?.pages).toBe(0);
    expect(plan.days[29]?.isBuffer).toBe(false);
  });

  it('splits a day across two khatmas when needed', () => {
    const plan = computeQuranPlan({ khatmas: 2, bufferDays: 0 });
    // 41 pages/day: day 15 covers global pages 575..615 -> khatma 1 p.575-604 then khatma 2 p.1-11
    expect(plan.days[14]?.segments).toEqual([
      { khatma: 1, from: 575, to: 604 },
      { khatma: 2, from: 1, to: 11 },
    ]);
  });

  it('supports a custom month length (29 days)', () => {
    const plan = computeQuranPlan({ khatmas: 1, bufferDays: 0, totalDays: 29 });
    expect(plan.pagesPerDay).toBe(21);
    expect(plan.days).toHaveLength(29);
    expect(sum(plan.days.map((d) => d.pages))).toBe(604);
  });

  it('rejects invalid input', () => {
    expect(() => computeQuranPlan({ khatmas: 0, bufferDays: 0 })).toThrow(RangeError);
    expect(() => computeQuranPlan({ khatmas: 1, bufferDays: 30 })).toThrow(RangeError);
  });
});
