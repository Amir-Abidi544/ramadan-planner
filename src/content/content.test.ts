import { describe, expect, it } from 'vitest';
import { LANGS } from '../config';
import {
  AGE_GROUPS,
  QURAN_PLAN_GOAL,
  ageGroupFor,
  allGoalIds,
  forPeriod,
  getContent,
  verifiedDhikr,
} from './index';

describe('content data files', () => {
  it.each(LANGS)('%s files are valid', (lang) => {
    expect(() => getContent(lang)).not.toThrow();
  });

  it('every language has the same goal ids, in the same order', () => {
    const ids = LANGS.map((l) => allGoalIds(getContent(l)));
    expect(ids[1]).toEqual(ids[0]);
    expect(ids[2]).toEqual(ids[0]);
    expect(ids[0]).toContain(QURAN_PLAN_GOAL);
    expect(new Set(ids[0]).size).toBe(ids[0]?.length);
  });

  it('every language has the same kids task ids per age group', () => {
    for (const group of AGE_GROUPS) {
      const ids = LANGS.map((l) => getContent(l).kidsTasks[group].map((t) => t.id));
      expect(ids[1]).toEqual(ids[0]);
      expect(ids[2]).toEqual(ids[0]);
    }
  });

  it('religious texts are placeholders until verified, and none is shown unverified', () => {
    for (const lang of LANGS) {
      for (const t of getContent(lang).texts.items) {
        if (!t.verified) expect(t.todo).toMatch(/^TODO/);
        else {
          expect(t.text.trim()).not.toBe('');
          if (t.type !== 'dhikr') expect(t.sourceRef.trim()).not.toBe('');
        }
      }
    }
  });
});

describe('Ramadan-only items', () => {
  it('are flagged the same way in every language', () => {
    const flags = LANGS.map((l) => {
      const c = getContent(l);
      const items = [
        ...c.goals.categories.flatMap((cat) => cat.items),
        ...AGE_GROUPS.flatMap((g) => c.kidsTasks[g]),
      ];
      return items.filter((i) => i.ramadanOnly).map((i) => i.id);
    });
    expect(flags[0]!.length).toBeGreaterThan(0);
    for (const f of flags) expect(f).toEqual(flags[0]);
  });

  it('leave enough tasks for another period in every age group', () => {
    for (const lang of LANGS) {
      for (const g of AGE_GROUPS) {
        expect(forPeriod(getContent(lang).kidsTasks[g], 'custom').length).toBeGreaterThanOrEqual(7);
      }
    }
  });
});

describe('tasbih phrases', () => {
  it('are the same Arabic phrases, in the same order, in every language', () => {
    const lists = LANGS.map((l) => verifiedDhikr(getContent(l)).map((t) => [t.id, t.text]));
    expect(lists[0]!.length).toBe(9);
    for (const list of lists) expect(list).toEqual(lists[0]);
  });

  it('have a Latin reading in French and English, none in Arabic', () => {
    for (const t of verifiedDhikr(getContent('fr'))) expect(t.transliteration).toBeTruthy();
    for (const t of verifiedDhikr(getContent('en'))) expect(t.transliteration).toBeTruthy();
    for (const t of verifiedDhikr(getContent('ar'))) expect(t.transliteration).toBeUndefined();
  });
});

describe('ageGroupFor', () => {
  it.each([
    [4, '4-6'],
    [6, '4-6'],
    [7, '7-10'],
    [10, '7-10'],
    [11, '11-14'],
    [14, '11-14'],
  ])('age %i -> %s', (age, group) => {
    expect(ageGroupFor(age)).toBe(group);
  });
});
