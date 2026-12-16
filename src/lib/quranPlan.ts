/**
 * Quran reading plan — pure functions, no side effects.
 *
 * Rule:
 *   availableDays = totalDays - bufferDays
 *   pagesPerDay   = ceil(604 * khatmas / availableDays)
 *   per prayer    = ceil(pagesPerDay / 5) for the first (pagesPerDay % 5) prayers,
 *                   floor(pagesPerDay / 5) for the others, so the 5 parts always add up
 *                   to pagesPerDay and no part exceeds ceil(pagesPerDay / 5).
 * Because pagesPerDay is rounded up, the last reading day(s) may need fewer pages; the
 * day-by-day schedule takes that into account so the grand total is exactly 604 * khatmas.
 */

export const QURAN_PAGES = 604;
export const PRAYERS_PER_DAY = 5;
export const DEFAULT_TOTAL_DAYS = 30;
export const MAX_KHATMAS = 3;
export const MAX_BUFFER_DAYS = 7;

export interface QuranPlanInput {
  khatmas: number;
  bufferDays: number;
  totalDays?: number;
}

/** A continuous run of pages inside one khatma (page numbers are 1-based, inclusive). */
export interface PageSegment {
  khatma: number;
  from: number;
  to: number;
}

export interface QuranDay {
  day: number;
  /** Reserved buffer day (no reading scheduled). */
  isBuffer: boolean;
  pages: number;
  segments: PageSegment[];
  perPrayer: number[];
}

export interface QuranPlan {
  khatmas: number;
  bufferDays: number;
  totalDays: number;
  totalPages: number;
  availableDays: number;
  pagesPerDay: number;
  perPrayer: number[];
  days: QuranDay[];
}

function assertInteger(name: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} must be an integer between ${min} and ${max}, got ${value}`);
  }
}

/** Split a number of pages into `prayers` parts whose sum is exactly `pages`. */
export function splitPerPrayer(pages: number, prayers: number = PRAYERS_PER_DAY): number[] {
  assertInteger('pages', pages, 0, Number.MAX_SAFE_INTEGER);
  assertInteger('prayers', prayers, 1, 100);
  const base = Math.floor(pages / prayers);
  const remainder = pages % prayers;
  return Array.from({ length: prayers }, (_, i) => (i < remainder ? base + 1 : base));
}

/** Pages per day for a given number of khatmas and buffer days. */
export function pagesPerDay(
  khatmas: number,
  bufferDays: number,
  totalDays: number = DEFAULT_TOTAL_DAYS,
): number {
  assertInteger('totalDays', totalDays, 1, 366);
  assertInteger('khatmas', khatmas, 1, MAX_KHATMAS);
  assertInteger('bufferDays', bufferDays, 0, Math.min(MAX_BUFFER_DAYS, totalDays - 1));
  const availableDays = totalDays - bufferDays;
  return Math.ceil((QURAN_PAGES * khatmas) / availableDays);
}

/** Convert a 0-based global page index into (khatma, page). */
function locate(globalIndex: number): { khatma: number; page: number } {
  return {
    khatma: Math.floor(globalIndex / QURAN_PAGES) + 1,
    page: (globalIndex % QURAN_PAGES) + 1,
  };
}

function segmentsFor(startIndex: number, count: number): PageSegment[] {
  const segments: PageSegment[] = [];
  let cursor = startIndex;
  let left = count;
  while (left > 0) {
    const { khatma, page } = locate(cursor);
    const take = Math.min(left, QURAN_PAGES - page + 1);
    segments.push({ khatma, from: page, to: page + take - 1 });
    cursor += take;
    left -= take;
  }
  return segments;
}

export function computeQuranPlan(input: QuranPlanInput): QuranPlan {
  const totalDays = input.totalDays ?? DEFAULT_TOTAL_DAYS;
  const { khatmas, bufferDays } = input;
  const perDay = pagesPerDay(khatmas, bufferDays, totalDays);
  const availableDays = totalDays - bufferDays;
  const totalPages = QURAN_PAGES * khatmas;

  const days: QuranDay[] = [];
  let read = 0;
  for (let day = 1; day <= totalDays; day++) {
    if (day > availableDays) {
      days.push({ day, isBuffer: true, pages: 0, segments: [], perPrayer: splitPerPrayer(0) });
      continue;
    }
    const pages = Math.min(perDay, totalPages - read);
    days.push({
      day,
      isBuffer: false,
      pages,
      segments: segmentsFor(read, pages),
      perPrayer: splitPerPrayer(pages),
    });
    read += pages;
  }

  return {
    khatmas,
    bufferDays,
    totalDays,
    totalPages,
    availableDays,
    pagesPerDay: perDay,
    perPrayer: splitPerPrayer(perDay),
    days,
  };
}
