import { describe, expect, it } from 'vitest';
import { LANGS } from '../config';
import { allGoalIds, forPeriod, getContent } from '../content';
import { fullPlanSchema } from './planSchema';
import { TEMPLATE_IDS, getTemplate, templateFromHash } from './templates';

describe('templates', () => {
  it('never assume a start date or invent children', () => {
    for (const id of TEMPLATE_IDS) {
      const t = getTemplate(id)!;
      expect(t.plan.startDate).toBe('');
      expect(t.plan.children).toEqual([]);
      expect(t.plan.plannerName).toBe('');
    }
  });

  it('only use goals that exist and fit their period, in every language', () => {
    for (const lang of LANGS) {
      const content = getContent(lang);
      const all = new Set(allGoalIds(content));
      for (const id of TEMPLATE_IDS) {
        const { plan } = getTemplate(id)!;
        const allowed = new Set(
          forPeriod(
            content.goals.categories.flatMap((c) => c.items),
            plan.period,
          ).map((g) => g.id),
        );
        for (const g of plan.goals) {
          expect(all.has(g), `${id}: ${g}`).toBe(true);
          expect(allowed.has(g), `${id}: ${g}`).toBe(true);
        }
      }
    }
  });

  it('become valid plans once the visitor adds what is missing', () => {
    for (const id of TEMPLATE_IDS) {
      const { plan } = getTemplate(id)!;
      const filled = {
        ...plan,
        startDate: '2027-05-17',
        children: plan.mode === 'family' ? [{ name: 'Lina', age: 7 }] : [],
      };
      expect(fullPlanSchema.safeParse(filled).success, id).toBe(true);
    }
  });

  it('open on the step that needs the visitor', () => {
    expect(getTemplate('family-habits')!.step).toBe(0);
    expect(getTemplate('dhul-hijja')!.step).toBe(1);
  });

  it('are read from the hash, and unknown ids are ignored', () => {
    expect(templateFromHash('#t=dhul-hijja')?.id).toBe('dhul-hijja');
    expect(templateFromHash('#t=nope')).toBeNull();
    expect(templateFromHash('#p=abc')).toBeNull();
    expect(templateFromHash('')).toBeNull();
  });
});
