import { z } from 'zod';
import { MAX_BUFFER_DAYS, MAX_KHATMAS } from './quranPlan';
import { RAMADAN_DAYS, parseISODate } from './dates';

/**
 * Wizard state. Error messages are keys of the `errors` section of the translation files.
 */

export const MIN_AGE = 4;
export const MAX_AGE = 14;
export const MAX_CHILDREN = 8;
export const MIN_YEAR = 2024;
export const MAX_YEAR = 2040;
/** Length of a non-Ramadan period ("another period" in the wizard). */
export const MIN_DAYS = 7;
export const MAX_DAYS = 40;
export const PERIODS = ['ramadan', 'custom'] as const;
export type Period = (typeof PERIODS)[number];

export const childSchema = z.object({
  name: z.string().trim().min(1, 'nameRequired').max(30, 'nameTooLong'),
  age: z
    .number({ error: 'ageRange' })
    .int('ageRange')
    .min(MIN_AGE, 'ageRange')
    .max(MAX_AGE, 'ageRange'),
});

export const whoSchema = z
  .object({
    mode: z.enum(['adult', 'family']),
    plannerName: z.string().trim().max(40, 'plannerNameTooLong'),
    children: z.array(childSchema).max(MAX_CHILDREN, 'childrenMax'),
  })
  .superRefine((v, ctx) => {
    if (v.mode === 'family' && v.children.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['children'], message: 'childrenMin' });
    }
  });

const daysField = z
  .number({ error: 'daysRange' })
  .int('daysRange')
  .min(MIN_DAYS, 'daysRange')
  .max(MAX_DAYS, 'daysRange');

export const dateSchema = z.object({
  period: z.enum(PERIODS),
  days: daysField,
  startDate: z
    .string()
    .min(1, 'required')
    .refine((s) => parseISODate(s) !== null, 'dateInvalid')
    .refine((s) => {
      const y = Number(s.slice(0, 4));
      return y >= MIN_YEAR && y <= MAX_YEAR;
    }, 'dateRange'),
});

export const goalsStepSchema = z.object({
  goals: z
    .array(z.string().regex(/^[a-z0-9-]+$/))
    .min(1, 'goalsMin')
    .max(50),
  khatmas: z.number().int('khatmas').min(1, 'khatmas').max(MAX_KHATMAS, 'khatmas'),
  bufferDays: z
    .number()
    .int('bufferRange')
    .min(0, 'bufferRange')
    .max(MAX_BUFFER_DAYS, 'bufferRange'),
});

/** Full plan = the three steps combined. */
export const fullPlanSchema = z
  .object({
    mode: z.enum(['adult', 'family']),
    plannerName: z.string().trim().max(40, 'plannerNameTooLong'),
    children: z.array(childSchema).max(MAX_CHILDREN, 'childrenMax'),
    // Defaults keep plans saved before "another period" existed working: they were Ramadan plans.
    period: z.enum(PERIODS).default('ramadan'),
    days: daysField.default(RAMADAN_DAYS),
    startDate: dateSchema.shape.startDate,
    goals: goalsStepSchema.shape.goals,
    khatmas: goalsStepSchema.shape.khatmas,
    bufferDays: goalsStepSchema.shape.bufferDays,
  })
  .superRefine((v, ctx) => {
    if (v.mode === 'family' && v.children.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['children'], message: 'childrenMin' });
    }
    if (v.bufferDays >= planDays(v)) {
      ctx.addIssue({ code: 'custom', path: ['bufferDays'], message: 'bufferRange' });
    }
  });

/** Number of days of a plan: Ramadan is always planned on 30 days. */
export function planDays(plan: { period: Period; days: number }): number {
  return plan.period === 'ramadan' ? RAMADAN_DAYS : plan.days;
}

export type Child = z.infer<typeof childSchema>;
export type Plan = z.infer<typeof fullPlanSchema>;

export const emptyPlan: Plan = {
  mode: 'adult',
  plannerName: '',
  children: [],
  period: 'ramadan',
  days: RAMADAN_DAYS,
  startDate: '',
  goals: [],
  khatmas: 1,
  bufferDays: 0,
};

/** Flattens zod issues into { "children.0.name": "nameRequired" } (first error per field). */
export function issuesToErrors(issues: readonly z.core.$ZodIssue[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.join('.');
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
