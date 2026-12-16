import { z } from 'zod';
import type { Lang } from '../config';
import goalsAr from './goals/ar.json';
import goalsEn from './goals/en.json';
import goalsFr from './goals/fr.json';
import kidsAr from './kids-tasks/ar.json';
import kidsEn from './kids-tasks/en.json';
import kidsFr from './kids-tasks/fr.json';
import textsAr from './texts/ar.json';
import textsEn from './texts/en.json';
import textsFr from './texts/fr.json';

export const CATEGORY_IDS = ['prayer', 'quran', 'charity', 'family', 'character'] as const;
export const AGE_GROUPS = ['4-6', '7-10', '11-14'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];
/** The goal that turns on the computed Quran reading plan. */
export const QURAN_PLAN_GOAL = 'quran-plan';

const item = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1).max(80),
  /** Only offered for a Ramadan plan (iftar, tarawih…), hidden for another period. */
  ramadanOnly: z.boolean().optional(),
});

export const goalsSchema = z.object({
  categories: z
    .array(
      z.object({ id: z.enum(CATEGORY_IDS), label: z.string().min(1), items: z.array(item).min(1) }),
    )
    .length(CATEGORY_IDS.length),
});

export const kidsTasksSchema = z.object({
  '4-6': z.array(item).min(1),
  '7-10': z.array(item).min(1),
  '11-14': z.array(item).min(1),
});

/**
 * Religious texts: placeholders until a verified text and its reference are provided.
 * A text can only be marked verified when it has both a text and a source reference.
 */
export const textsSchema = z.object({
  _comment: z.string().optional(),
  items: z.array(
    z
      .object({
        id: z.string(),
        type: z.enum(['verse', 'hadith', 'dua', 'dhikr']),
        text: z.string(),
        sourceRef: z.string(),
        verified: z.boolean(),
        /** Latin-letter reading of an Arabic dhikr phrase (FR/EN only). */
        transliteration: z.string().optional(),
        todo: z.string().optional(),
      })
      // Verses, hadith and duas need a source. Short dhikr formulas (tasbih presets) may
      // omit it: they are not quotations, and no reference is ever invented for them.
      .refine(
        (t) =>
          !t.verified ||
          (t.text.trim() !== '' && (t.type === 'dhikr' || t.sourceRef.trim() !== '')),
        { message: 'A verified text needs text, and a sourceRef unless it is a dhikr phrase' },
      ),
  ),
});

export type Goals = z.infer<typeof goalsSchema>;
export type KidsTasks = z.infer<typeof kidsTasksSchema>;
export type Texts = z.infer<typeof textsSchema>;
export type ContentItem = z.infer<typeof item>;

export interface Content {
  goals: Goals;
  kidsTasks: KidsTasks;
  texts: Texts;
}

const raw = {
  fr: { goals: goalsFr, kidsTasks: kidsFr, texts: textsFr },
  ar: { goals: goalsAr, kidsTasks: kidsAr, texts: textsAr },
  en: { goals: goalsEn, kidsTasks: kidsEn, texts: textsEn },
} as const;

const cache = new Map<Lang, Content>();

/** Validated content for a language (throws at build time if a data file is malformed). */
export function getContent(lang: Lang): Content {
  const cached = cache.get(lang);
  if (cached) return cached;
  const src = raw[lang];
  const content: Content = {
    goals: goalsSchema.parse(src.goals),
    kidsTasks: kidsTasksSchema.parse(src.kidsTasks),
    texts: textsSchema.parse(src.texts),
  };
  cache.set(lang, content);
  return content;
}

/** Only texts that have been verified and have a source are ever shown. */
export function verifiedTexts(content: Content) {
  return content.texts.items.filter((t) => t.verified);
}

/** Verified dhikr phrases offered as presets by the tasbeeh counter. */
export function verifiedDhikr(content: Content) {
  return verifiedTexts(content).filter((t) => t.type === 'dhikr');
}

/** Items that fit the chosen period: everything for Ramadan, no Ramadan-only item otherwise. */
export function forPeriod<T extends { ramadanOnly?: boolean | undefined }>(
  items: readonly T[],
  period: 'ramadan' | 'custom',
): T[] {
  return period === 'ramadan' ? [...items] : items.filter((i) => !i.ramadanOnly);
}

export function allGoalIds(content: Content): string[] {
  return content.goals.categories.flatMap((c) => c.items.map((i) => i.id));
}

export function goalLabel(content: Content, id: string): string {
  for (const c of content.goals.categories) {
    const found = c.items.find((i) => i.id === id);
    if (found) return found.label;
  }
  return id;
}

export function ageGroupFor(age: number): AgeGroup {
  if (age <= 6) return '4-6';
  if (age <= 10) return '7-10';
  return '11-14';
}
