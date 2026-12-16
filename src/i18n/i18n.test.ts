import { describe, expect, it } from 'vitest';
import ar from './ar.json';
import en from './en.json';
import fr from './fr.json';
import { dir, fmt, formatDate, formatNumber, localizedPath, plural, t } from './index';

function keys(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return [prefix];
  return Object.entries(obj).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe('translations', () => {
  // Plural objects may have extra categories in Arabic; everything else must match exactly.
  const strip = (list: string[]) => list.filter((k) => !/\.(zero|two|few|many)$/.test(k));
  it('FR, AR and EN have the same keys', () => {
    expect(strip(keys(ar))).toEqual(keys(fr));
    expect(strip(keys(en))).toEqual(keys(fr));
  });

  it('arrays have the same length in every language', () => {
    expect(ar.wizard.steps).toHaveLength(fr.wizard.steps.length);
    expect(en.prayers).toHaveLength(5);
    expect(ar.pages.privacy.body).toHaveLength(fr.pages.privacy.body.length);
  });
});

describe('formatting', () => {
  it('uses Western digits in Arabic (Maghreb convention)', () => {
    expect(formatNumber(2027, 'ar')).toBe('2027');
    expect(formatDate('2027-02-08', 'ar')).toContain('2027');
    expect(formatDate('2027-02-08', 'ar')).not.toMatch(/[٠-٩]/);
  });

  it('formats dates in each language without time-zone drift', () => {
    expect(formatDate('2027-02-08', 'fr')).toBe('8 février 2027');
    expect(formatDate('2027-02-08', 'en')).toBe('8 February 2027');
  });

  it('fills placeholders and leaves unknown ones', () => {
    expect(fmt('Jour {n} / {x}', { n: 3 }, 'fr')).toBe('Jour 3 / {x}');
  });

  it('sets the direction per language', () => {
    expect(dir('ar')).toBe('rtl');
    expect(dir('fr')).toBe('ltr');
  });

  it('builds localized paths', () => {
    expect(localizedPath('ar')).toBe('/ar/');
    expect(localizedPath('en', '/privacy')).toBe('/en/privacy/');
  });
});

describe('plural', () => {
  it('applies Arabic number agreement', () => {
    const age = t('ar').pdf.childAge;
    expect(plural(age, 5, 'ar', { age: 5 })).toBe('5 سنوات');
    expect(plural(age, 12, 'ar', { age: 12 })).toBe('12 سنة');
    const k = t('ar').wizard.goals.khatmaOption;
    expect(plural(k, 1, 'ar')).toBe('ختمة واحدة');
    expect(plural(k, 2, 'ar')).toBe('ختمتان');
    expect(plural(k, 3, 'ar')).toBe('3 ختمات');
  });

  it('handles French and English', () => {
    expect(plural(t('fr').wizard.goals.khatmaOption, 1, 'fr')).toBe('1 lecture complète');
    expect(plural(t('fr').wizard.goals.khatmaOption, 3, 'fr')).toBe('3 lectures complètes');
    expect(plural(t('en').pdf.childAge, 9, 'en', { age: 9 })).toBe('9 years old');
  });
});
