import { describe, expect, it } from 'vitest';
import type { Plan } from './planSchema';
import { buildShareUrl, decodePlan, encodePlan, planFromHash } from './shareLink';

const family: Plan = {
  mode: 'family',
  plannerName: 'Famille Ben Ali',
  children: [
    { name: 'Yasmine', age: 5 },
    { name: 'عمر', age: 9 },
  ],
  period: 'ramadan',
  days: 30,
  startDate: '2027-02-08',
  goals: ['prayer-on-time', 'quran-plan', 'family-iftar'],
  khatmas: 2,
  bufferDays: 3,
};

describe('share link', () => {
  it('leaves names out by default and keeps every other choice', () => {
    const decoded = decodePlan(encodePlan(family, { includeNames: false }));
    expect(decoded).toEqual({
      ...family,
      plannerName: '',
      children: [
        { name: '', age: 5 },
        { name: '', age: 9 },
      ],
    });
  });

  it('round-trips names (including Arabic) when asked to', () => {
    expect(decodePlan(encodePlan(family, { includeNames: true }))).toEqual(family);
  });

  it('never contains a first name when names are excluded', () => {
    const encoded = encodePlan(family, { includeNames: false });
    const json = atob(
      encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4),
    );
    expect(json).not.toContain('Yasmine');
    expect(json).not.toContain('Ben Ali');
  });

  it('is URL-safe', () => {
    expect(encodePlan(family, { includeNames: true })).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('puts the plan in the fragment, not in the query string', () => {
    const url = buildShareUrl('https://example.org/fr/', family, { includeNames: false });
    expect(url.startsWith('https://example.org/fr/#p=')).toBe(true);
    expect(new URL(url).search).toBe('');
    expect(planFromHash(new URL(url).hash)?.startDate).toBe('2027-02-08');
  });

  it.each(['', 'not-base64!', 'e30', btoa('{"v":99}'), 'A'.repeat(5000)])(
    'rejects invalid payload %#',
    (value) => {
      expect(decodePlan(value)).toBeNull();
    },
  );

  it('rejects a payload with out-of-range values', () => {
    const bad = btoa(
      JSON.stringify({ v: 1, m: 'a', c: [], s: '2027-02-08', g: ['quran-plan'], k: 9, b: 0 }),
    );
    expect(decodePlan(bad)).toBeNull();
  });

  it('returns null when the hash has no plan', () => {
    expect(planFromHash('')).toBeNull();
    expect(planFromHash('#other=1')).toBeNull();
  });
});

describe('share link for another period', () => {
  it('round-trips the period and its number of days', () => {
    const custom: Plan = { ...family, period: 'custom', days: 14 };
    expect(decodePlan(encodePlan(custom, { includeNames: true }))).toEqual(custom);
  });

  it('reads an old link without a period as Ramadan', () => {
    const old = Buffer.from(
      JSON.stringify({ v: 1, m: 'a', c: [], s: '2027-02-08', g: ['charity-give'], k: 1, b: 0 }),
    ).toString('base64url');
    expect(decodePlan(old)).toMatchObject({ period: 'ramadan', days: 30 });
  });

  it('rejects another period without a valid number of days', () => {
    const bad = Buffer.from(
      JSON.stringify({
        v: 1,
        m: 'a',
        c: [],
        s: '2027-02-08',
        r: 'c',
        d: 3,
        g: ['charity-give'],
        k: 1,
        b: 0,
      }),
    ).toString('base64url');
    expect(decodePlan(bad)).toBeNull();
  });
});
