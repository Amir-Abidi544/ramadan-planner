import { useState } from 'react';
import { getContent } from '../../content';
import { fmt, formatDate, localizedPath, plural, t, type Lang } from '../../i18n';
import { daysBetween, localTodayISO, ramadanDayFor } from '../../lib/dates';
import { checklistItemLabel, plannerTitle } from '../../lib/format';
import { buildPlanner, checklistItemIds } from '../../lib/planner';
import { loadPlan, loadProgress, loadTasbeeh, planId, progressKey } from '../../lib/storage';
import { ArrowForward, Star } from '../ui/icons';

/** Items listed before "and N more". */
const SHOWN = 3;

/**
 * For a returning visitor: where they are today, read only from this browser.
 * Renders nothing on a first visit, before a plan exists, or once the plan is over.
 */
export default function Today({ lang }: { lang: Lang }) {
  const d = t(lang);
  const h = d.home.today;
  const [plan] = useState(loadPlan);
  const [tasbih] = useState(loadTasbeeh);
  if (!plan) return null;

  const planner = buildPlanner(plan, getContent(lang), (n) =>
    fmt(d.wizard.who.childLabel, { n }, lang),
  );
  const today = localTodayISO();
  const dayNumber = ramadanDayFor(planner.startDate, today, planner.totalDays);
  const before = today < planner.startDate;
  if (dayNumber === null && !before) return null;

  const checklistHref = localizedPath(lang, 'checklist');
  const tasbihHref = localizedPath(lang, 'tasbeeh');
  const title = plannerTitle(planner, d, lang);

  let info;
  let list = null;
  if (dayNumber === null) {
    info = (
      <p className="text-ink">
        {plural(h.startsIn, daysBetween(today, planner.startDate), lang)}
        <span className="text-muted"> · {formatDate(planner.startDate, lang)}</span>
      </p>
    );
  } else {
    const day = planner.days[dayNumber - 1]!;
    const progress = loadProgress(planId(plan));
    const ids = checklistItemIds(day);
    const left = ids.filter((itemId) => !progress[progressKey(day.day, itemId)]);
    const done = ids.length - left.length;
    const progressText = fmt(d.checklist.progress, { done, total: ids.length }, lang);
    info = (
      <>
        <p className="tnum font-serif text-xl font-semibold text-ink">
          {fmt(h.day, { n: dayNumber, total: planner.totalDays }, lang)}
        </p>
        <p className="text-sm text-muted">
          {formatDate(day.date, lang, { weekday: 'long', day: 'numeric', month: 'long' })} ·{' '}
          <bdi>{title}</bdi>
        </p>
        {ids.length > 0 && left.length === 0 ? (
          <p className="mt-2 flex items-center gap-2 font-semibold text-teal-dark">
            <Star size={16} filled className="text-teal" />
            {d.checklist.dayComplete}
          </p>
        ) : (
          ids.length > 0 && (
            <div className="mt-2 flex max-w-sm items-center gap-3">
              <progress
                className="block h-2 flex-1 overflow-hidden rounded-full [&::-moz-progress-bar]:bg-teal [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-teal"
                max={ids.length}
                value={done}
                aria-label={progressText}
              />
              <span className="tnum text-sm text-muted">{progressText}</span>
            </div>
          )
        )}
      </>
    );
    if (left.length > 0) {
      list = (
        <div className="grid content-start gap-2 md:border-s md:border-line md:ps-8">
          <p className="text-sm font-semibold text-ink">{h.left}</p>
          <ul className="grid gap-1.5 text-sm">
            {left.slice(0, SHOWN).map((itemId) => {
              const { label, detail } = checklistItemLabel(itemId, day, planner, d, lang);
              return (
                <li key={itemId} className="flex items-baseline gap-2.5">
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 translate-y-[-2px] rounded-full bg-muted"
                  />
                  <span>
                    {label}
                    {itemId.startsWith('child:') && detail && (
                      <bdi className="text-muted"> · {detail}</bdi>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {left.length > SHOWN && (
            <p className="tnum text-sm text-muted">{plural(h.more, left.length - SHOWN, lang)}</p>
          )}
        </div>
      );
    }
  }

  // Phone: day, what is left, then the buttons. Desktop: day and buttons on the start
  // side, what is left on the end side, so the buttons stay next to what they open.
  const areas = list
    ? "[grid-template-areas:'info'_'list'_'actions'] md:grid-cols-2 md:[grid-template-areas:'info_list'_'actions_list']"
    : "[grid-template-areas:'info'_'actions']";

  return (
    <section aria-labelledby="today-title" className="mx-auto max-w-6xl px-4 pt-6">
      <div className={`card grid gap-x-8 gap-y-5 p-5 sm:p-6 ${areas}`}>
        <div className="grid content-start gap-1 [grid-area:info]">
          <h2 id="today-title" className="font-sans text-sm font-normal text-muted">
            {h.title}
          </h2>
          {info}
        </div>
        {list && <div className="[grid-area:list]">{list}</div>}
        <div className="grid gap-2 self-end [grid-area:actions] sm:flex sm:flex-wrap">
          <a href={checklistHref} className="btn btn-primary">
            {h.open}
            <ArrowForward />
          </a>
          <a href={tasbihHref} className="btn btn-secondary tnum">
            {tasbih.total > 0 ? fmt(h.tasbih, { n: tasbih.total }, lang) : h.tasbihOpen}
          </a>
        </div>
      </div>
    </section>
  );
}
