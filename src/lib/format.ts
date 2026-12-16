import { fmt, plural, type Dict, type Lang } from '../i18n';
import type { Planner, PlannerDay } from './planner';
import type { QuranDay } from './quranPlan';

/** "p. 43–63", or "lecture 1 · p. 575–604 / lecture 2 · p. 1–11" for several khatmas. */
export function formatQuranRange(day: QuranDay, khatmas: number, d: Dict, lang: Lang): string {
  if (day.isBuffer) return d.calendar.buffer;
  if (day.pages === 0) return d.calendar.noReading;
  return day.segments
    .map((s) => {
      const pages = fmt(d.calendar.pages, { from: s.from, to: s.to }, lang);
      return khatmas > 1 ? `${fmt(d.calendar.khatma, { n: s.khatma }, lang)} · ${pages}` : pages;
    })
    .join(' / ');
}

/** "Fajr 5 · Dhuhr 4 · …" (prayers with 0 pages are skipped). */
export function formatPerPrayer(perPrayer: readonly number[], d: Dict, lang: Lang): string {
  return perPrayer
    .map((n, i) => ({ n, name: d.prayers[i] ?? '' }))
    .filter((p) => p.n > 0)
    .map((p) => `${p.name} ${fmt('{n}', { n: p.n }, lang)}`)
    .join(' · ');
}

/** Title without a name: "Mon planning de Ramadan", or "Mon planning de 14 jours" for another period. */
export function untitledPlanner(
  planner: Pick<Planner, 'period' | 'totalDays'>,
  d: Dict,
  lang: Lang,
): string {
  return planner.period === 'ramadan'
    ? d.pdf.title
    : plural(d.pdf.titleCustom, planner.totalDays, lang);
}

/** Full PDF title, with the planner name when there is one. */
export function plannerTitle(
  planner: Pick<Planner, 'period' | 'totalDays' | 'title'>,
  d: Dict,
  lang: Lang,
): string {
  if (!planner.title) return untitledPlanner(planner, d, lang);
  const template = planner.period === 'ramadan' ? d.pdf.familyTitle : d.pdf.familyTitleCustom;
  return fmt(template, { name: planner.title }, lang);
}

/** Label (and small detail line) of one checklist item, as shown in the checklist. */
export function checklistItemLabel(
  itemId: string,
  day: PlannerDay,
  planner: Pick<Planner, 'quran'>,
  d: Dict,
  lang: Lang,
): { label: string; detail: string | null } {
  if (itemId === 'quran' && day.quran && planner.quran) {
    return {
      label: fmt(
        d.checklist.quranItem,
        { range: formatQuranRange(day.quran, planner.quran.khatmas, d, lang) },
        lang,
      ),
      detail: formatPerPrayer(day.quran.perPrayer, d, lang),
    };
  }
  if (itemId.startsWith('goal:')) {
    return { label: day.goals.find((g) => `goal:${g.id}` === itemId)?.label ?? '', detail: null };
  }
  if (itemId.startsWith('child:')) {
    const entry = day.children.find((x) => `child:${x.child.index}` === itemId);
    return { label: entry?.task.label ?? '', detail: entry?.child.name ?? null };
  }
  return { label: '', detail: null };
}
