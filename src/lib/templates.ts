import { emptyPlan, type Plan } from './planSchema';

/**
 * Ready-made starting points. They prefill the wizard and open it on the first step that
 * still needs the visitor: the start date is never assumed, children are never invented.
 */
export const TEMPLATE_IDS = ['ramadan-quran', 'dhul-hijja', 'family-habits'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export interface Template {
  id: TemplateId;
  /** Wizard step to open: 0 = who, 1 = date. */
  step: 0 | 1;
  plan: Plan;
}

const TEMPLATES: Record<TemplateId, Template> = {
  'ramadan-quran': {
    id: 'ramadan-quran',
    step: 1,
    plan: {
      ...emptyPlan,
      period: 'ramadan',
      days: 30,
      goals: ['prayer-on-time', 'quran-plan', 'charity-give', 'character-words'],
      khatmas: 1,
      bufferDays: 2,
    },
  },
  'dhul-hijja': {
    id: 'dhul-hijja',
    step: 1,
    plan: {
      ...emptyPlan,
      period: 'custom',
      days: 10,
      goals: ['prayer-on-time', 'prayer-adhkar', 'quran-meaning', 'charity-give', 'family-call'],
    },
  },
  'family-habits': {
    id: 'family-habits',
    step: 0,
    plan: {
      ...emptyPlan,
      mode: 'family',
      period: 'custom',
      days: 30,
      goals: [
        'prayer-on-time',
        'family-story',
        'charity-help',
        'character-thanks',
        'character-patience',
      ],
    },
  },
};

export function getTemplate(id: string): Template | null {
  return (TEMPLATE_IDS as readonly string[]).includes(id) ? TEMPLATES[id as TemplateId] : null;
}

/** Reads a template from a location hash such as "#t=dhul-hijja". */
export function templateFromHash(hash: string): Template | null {
  const value = new URLSearchParams(hash.replace(/^#/, '')).get('t');
  return value ? getTemplate(value) : null;
}
