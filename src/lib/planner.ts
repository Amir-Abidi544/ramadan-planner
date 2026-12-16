import {
  QURAN_PLAN_GOAL,
  ageGroupFor,
  type AgeGroup,
  type Content,
  type ContentItem,
  forPeriod,
} from '../content';
import { ramadanCalendar, type ISODate } from './dates';
import { planDays, type Period, type Plan } from './planSchema';
import { computeQuranPlan, type QuranDay, type QuranPlan } from './quranPlan';

export interface PlannerChild {
  index: number;
  /** Display name: the first name, or a generic label when names were left out. */
  name: string;
  age: number;
  group: AgeGroup;
}

export interface PlannerDay {
  day: number;
  date: ISODate;
  quran: QuranDay | null;
  goals: ContentItem[];
  children: Array<{ child: PlannerChild; task: ContentItem }>;
}

export interface Planner {
  title: string | null;
  period: Period;
  /** Number of days planned (30 for Ramadan). */
  totalDays: number;
  startDate: ISODate;
  endDate: ISODate;
  quran: QuranPlan | null;
  goals: ContentItem[];
  children: PlannerChild[];
  days: PlannerDay[];
}

/** Siblings in the same age group start at different points of the list. */
const SIBLING_OFFSET = 5;

export function childTaskFor(
  tasks: readonly ContentItem[],
  day: number,
  childIndex: number,
): ContentItem {
  const n = tasks.length;
  const task = tasks[(day - 1 + childIndex * SIBLING_OFFSET) % n];
  if (!task) throw new Error('Empty task list');
  return task;
}

export function buildPlanner(
  plan: Plan,
  content: Content,
  childFallbackName: (n: number) => string,
): Planner {
  const selected = new Set(plan.goals);
  // Keep the content order, ignore unknown ids (e.g. from an old share link).
  // Ramadan-only goals (iftar, tarawih…) are dropped for another period.
  const allGoals = forPeriod(
    content.goals.categories.flatMap((c) => c.items),
    plan.period,
  );
  const totalDays = planDays(plan);
  const hasQuranPlan = selected.has(QURAN_PLAN_GOAL);
  const goals = allGoals.filter((g) => selected.has(g.id) && g.id !== QURAN_PLAN_GOAL);
  const quran = hasQuranPlan
    ? computeQuranPlan({
        khatmas: plan.khatmas,
        bufferDays: plan.bufferDays,
        totalDays,
      })
    : null;

  const children: PlannerChild[] =
    plan.mode === 'family'
      ? plan.children.map((c, index) => ({
          index,
          name: c.name.trim() || childFallbackName(index + 1),
          age: c.age,
          group: ageGroupFor(c.age),
        }))
      : [];

  const calendar = ramadanCalendar(plan.startDate, totalDays);
  const tasks = {
    '4-6': forPeriod(content.kidsTasks['4-6'], plan.period),
    '7-10': forPeriod(content.kidsTasks['7-10'], plan.period),
    '11-14': forPeriod(content.kidsTasks['11-14'], plan.period),
  };
  const days: PlannerDay[] = calendar.map(({ day, date }) => ({
    day,
    date,
    quran: quran?.days[day - 1] ?? null,
    goals,
    children: children.map((child) => ({
      child,
      task: childTaskFor(tasks[child.group], day, child.index),
    })),
  }));

  return {
    title: plan.plannerName.trim() || null,
    period: plan.period,
    totalDays,
    startDate: calendar[0]!.date,
    endDate: calendar[calendar.length - 1]!.date,
    quran,
    goals,
    children,
    days,
  };
}

/** Stable ids of the checklist items of a day. */
export function checklistItemIds(day: PlannerDay): string[] {
  const ids: string[] = [];
  if (day.quran && !day.quran.isBuffer && day.quran.pages > 0) ids.push('quran');
  for (const g of day.goals) ids.push(`goal:${g.id}`);
  for (const c of day.children) ids.push(`child:${c.child.index}`);
  return ids;
}
