import { describe, expect, it } from 'vitest';
import { getContent } from '../content';
import { t } from '../i18n';
import { plannerTitle, untitledPlanner } from './format';
import { buildPlanner, checklistItemIds, childTaskFor } from './planner';
import { fullPlanSchema, issuesToErrors, type Plan } from './planSchema';
import { planId } from './storage';

const content = getContent('fr');
const fallback = (n: number) => `Enfant ${n}`;

const plan: Plan = {
  mode: 'family',
  plannerName: '  Famille Test ',
  children: [
    { name: 'Lina', age: 5 },
    { name: '', age: 12 },
  ],
  period: 'ramadan',
  days: 30,
  startDate: '2027-02-08',
  goals: ['family-iftar', 'quran-plan', 'prayer-on-time', 'unknown-goal'],
  khatmas: 1,
  bufferDays: 2,
};

describe('buildPlanner', () => {
  const planner = buildPlanner(plan, content, fallback);

  it('builds 30 dated days', () => {
    expect(planner.days).toHaveLength(30);
    expect(planner.startDate).toBe('2027-02-08');
    expect(planner.endDate).toBe('2027-03-09');
    expect(planner.title).toBe('Famille Test');
  });

  it('keeps known goals in content order and handles the Quran plan separately', () => {
    expect(planner.goals.map((g) => g.id)).toEqual(['prayer-on-time', 'family-iftar']);
    expect(planner.quran?.pagesPerDay).toBe(22); // ceil(604 / 28)
    expect(planner.days[28]?.quran?.isBuffer).toBe(true);
  });

  it('gives each child a task from their age group, with a fallback name', () => {
    expect(planner.children.map((c) => [c.name, c.group])).toEqual([
      ['Lina', '4-6'],
      ['Enfant 2', '11-14'],
    ]);
    const day1 = planner.days[0]!;
    expect(day1.children[0]?.task.id.startsWith('k4-')).toBe(true);
    expect(day1.children[1]?.task.id.startsWith('k11-')).toBe(true);
  });

  it('lists checklist ids, without the Quran on buffer days', () => {
    expect(checklistItemIds(planner.days[0]!)).toEqual([
      'quran',
      'goal:prayer-on-time',
      'goal:family-iftar',
      'child:0',
      'child:1',
    ]);
    expect(checklistItemIds(planner.days[29]!)).not.toContain('quran');
  });

  it('has no children for an adult plan, and no Quran plan when not selected', () => {
    const adult = buildPlanner(
      { ...plan, mode: 'adult', goals: ['charity-give'] },
      content,
      fallback,
    );
    expect(adult.children).toEqual([]);
    expect(adult.quran).toBeNull();
    expect(adult.days[0]?.quran).toBeNull();
  });
});

describe('childTaskFor', () => {
  const tasks = content.kidsTasks['4-6'];
  it('rotates through the list and offsets siblings', () => {
    expect(childTaskFor(tasks, 1, 0)).toBe(tasks[0]);
    expect(childTaskFor(tasks, tasks.length + 1, 0)).toBe(tasks[0]);
    expect(childTaskFor(tasks, 1, 1)).not.toBe(childTaskFor(tasks, 1, 0));
  });
});

describe('plan validation', () => {
  it('accepts a valid plan', () => {
    expect(
      fullPlanSchema.safeParse({ ...plan, children: [{ name: 'Lina', age: 5 }] }).success,
    ).toBe(true);
  });

  it('reports translated error keys per field', () => {
    const result = fullPlanSchema.safeParse({
      ...plan,
      children: [{ name: ' ', age: 3 }],
      startDate: '2027-02-30',
      goals: [],
      bufferDays: 9,
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(issuesToErrors(result.error.issues)).toMatchObject({
      'children.0.name': 'nameRequired',
      'children.0.age': 'ageRange',
      startDate: 'dateInvalid',
      goals: 'goalsMin',
      bufferDays: 'bufferRange',
    });
  });

  it('requires at least one child in family mode', () => {
    const result = fullPlanSchema.safeParse({ ...plan, children: [] });
    expect(result.success).toBe(false);
    if (!result.success) expect(issuesToErrors(result.error.issues).children).toBe('childrenMin');
  });

  it('rejects a date outside the supported years', () => {
    const result = fullPlanSchema.safeParse({ ...plan, startDate: '2099-01-01' });
    expect(result.success).toBe(false);
  });
});

describe('planId', () => {
  it('is stable and ignores names', () => {
    const renamed = { ...plan, children: plan.children.map((c) => ({ ...c, name: 'X' })) };
    expect(planId(plan)).toBe(planId(renamed));
    expect(planId(plan)).not.toBe(planId({ ...plan, khatmas: 2 }));
  });
});

describe('another period', () => {
  const custom: Plan = { ...plan, period: 'custom', days: 10, bufferDays: 0 };
  const planner = buildPlanner(custom, content, fallback);
  const named = {
    ...custom,
    children: [
      { name: 'Lina', age: 5 },
      { name: 'Adam', age: 12 },
    ],
  };

  it('plans the chosen number of days', () => {
    expect(planner.period).toBe('custom');
    expect(planner.totalDays).toBe(10);
    expect(planner.days).toHaveLength(10);
    expect(planner.endDate).toBe('2027-02-17');
  });

  it('spreads the Quran plan over those days', () => {
    expect(planner.quran?.totalDays).toBe(10);
    expect(planner.quran?.pagesPerDay).toBe(61);
    const total = planner.days.reduce((n, d) => n + (d.quran?.pages ?? 0), 0);
    expect(total).toBe(604);
  });

  it('drops Ramadan-only goals and children tasks', () => {
    expect(planner.goals.map((g) => g.id)).toEqual(['prayer-on-time']);
    for (const day of planner.days) {
      for (const c of day.children) expect(c.task.ramadanOnly).toBeFalsy();
    }
  });

  it('keeps Ramadan plans on 30 days whatever the stored number of days', () => {
    expect(buildPlanner({ ...plan, days: 12 }, content, fallback).days).toHaveLength(30);
  });

  it('validates the number of days and the buffer against it', () => {
    expect(fullPlanSchema.safeParse({ ...named, days: 6 }).success).toBe(false);
    expect(fullPlanSchema.safeParse({ ...named, days: 41 }).success).toBe(false);
    const r = fullPlanSchema.safeParse({ ...named, days: 7, bufferDays: 7 });
    expect(r.success).toBe(false);
    if (!r.success) expect(issuesToErrors(r.error.issues)).toEqual({ bufferDays: 'bufferRange' });
  });

  it('reads plans saved before periods existed as Ramadan plans', () => {
    const ramadan: Plan = { ...named, period: 'ramadan', days: 30, bufferDays: 2 };
    const old: Partial<Plan> = { ...ramadan };
    delete old.period;
    delete old.days;
    const parsed = fullPlanSchema.parse(old);
    expect(parsed.period).toBe('ramadan');
    expect(parsed.days).toBe(30);
    expect(planId(parsed)).toBe(planId(ramadan));
  });

  it('gives another period its own progress id', () => {
    expect(planId(custom)).not.toBe(planId({ ...custom, days: 11 }));
    expect(planId(custom)).not.toBe(planId({ ...plan, bufferDays: 0 }));
  });
});

describe('planner titles', () => {
  const custom = (totalDays: number, title: string | null = null) => ({
    period: 'custom' as const,
    totalDays,
    title,
  });

  it('names a Ramadan plan as before', () => {
    const ramadan = { period: 'ramadan' as const, totalDays: 30, title: null };
    expect(untitledPlanner(ramadan, t('fr'), 'fr')).toBe('Mon planning de Ramadan');
    expect(plannerTitle({ ...ramadan, title: 'Famille A' }, t('fr'), 'fr')).toBe(
      'Planning de Ramadan — Famille A',
    );
  });

  it('names another period by its length, with Arabic plural forms', () => {
    expect(untitledPlanner(custom(10), t('fr'), 'fr')).toBe('Mon planning de 10 jours');
    expect(untitledPlanner(custom(10), t('en'), 'en')).toBe('My 10-day planner');
    expect(untitledPlanner(custom(10), t('ar'), 'ar')).toBe('مخططي لمدة 10 أيام');
    expect(untitledPlanner(custom(14), t('ar'), 'ar')).toBe('مخططي لمدة 14 يومًا');
    expect(plannerTitle(custom(10, 'Famille A'), t('fr'), 'fr')).toBe('Planning — Famille A');
  });
});
