import { useEffect, useRef, useState } from 'react';
import { getContent } from '../../content';
import { fmt, formatDate, localizedPath, t, type Lang } from '../../i18n';
import { localTodayISO, ramadanDayFor } from '../../lib/dates';
import { checklistItemLabel, untitledPlanner } from '../../lib/format';
import { buildPlanner, checklistItemIds, type PlannerDay } from '../../lib/planner';
import type { Plan } from '../../lib/planSchema';
import { planFromHash } from '../../lib/shareLink';
import { Reminders } from '../reminders/Reminders';
import { ArrowBack, ArrowForward, Star } from '../ui/icons';
import {
  NOTE_MAX,
  clearProgress,
  loadNotes,
  loadPlan,
  loadProgress,
  planId,
  progressKey,
  saveNotes,
  saveProgress,
  storageAvailable,
  type Progress,
} from '../../lib/storage';

/** Rendered with client:only: everything here comes from this browser (URL fragment, localStorage). */
export default function Checklist({ lang }: { lang: Lang }) {
  const d = t(lang);
  const c = d.checklist;
  const [plan] = useState<Plan | null>(() => planFromHash(window.location.hash) ?? loadPlan());
  const [canSave] = useState(storageAvailable);

  if (!plan) {
    return (
      <div className="card mt-6 grid justify-items-start gap-4 p-6">
        <p>{c.empty}</p>
        <a className="btn btn-primary" href={`${localizedPath(lang)}#planner`}>
          {c.create}
        </a>
      </div>
    );
  }
  return <ChecklistView plan={plan} lang={lang} canSave={canSave} />;
}

function ChecklistView({ plan, lang, canSave }: { plan: Plan; lang: Lang; canSave: boolean }) {
  const d = t(lang);
  const c = d.checklist;
  const planner = buildPlanner(plan, getContent(lang), (n) =>
    fmt(d.wizard.who.childLabel, { n }, lang),
  );
  const id = planId(plan);
  const [progress, setProgress] = useState<Progress>(() => loadProgress(id));
  const [notes, setNotes] = useState(() => loadNotes(id));
  const [resetArmed, setResetArmed] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const today = localTodayISO();
  const todayDay = ramadanDayFor(planner.startDate, today, planner.totalDays);
  const before = today < planner.startDate;
  const [current, setCurrent] = useState(todayDay ?? (before ? 1 : planner.days.length));
  const day = planner.days[current - 1]!;
  const chipsRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    chipsRef.current
      ?.querySelector<HTMLElement>('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [current]);

  function toggle(itemId: string, on: boolean) {
    setProgress((prev) => {
      const next = { ...prev };
      const key = progressKey(current, itemId);
      if (on) next[key] = true;
      else delete next[key];
      saveProgress(id, next);
      return next;
    });
    setResetDone(false);
  }

  function writeNote(text: string) {
    setNotes((prev) => {
      const next = { ...prev, [current]: text.slice(0, NOTE_MAX) };
      saveNotes(id, next);
      return next;
    });
  }

  function reset() {
    if (!resetArmed) {
      setResetArmed(true);
      return;
    }
    clearProgress(id);
    setProgress({});
    setResetArmed(false);
    setResetDone(true);
  }

  const doneOf = (dd: PlannerDay) =>
    checklistItemIds(dd).filter((itemId) => progress[progressKey(dd.day, itemId)]).length;
  const monthTotal = planner.days.reduce((sum, dd) => sum + checklistItemIds(dd).length, 0);
  const monthDone = planner.days.reduce((sum, dd) => sum + doneOf(dd), 0);
  const dayIds = checklistItemIds(day);

  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5">
      {planner.title ? (
        <p className="text-lg text-muted">
          <bdi>{planner.title}</bdi>
        </p>
      ) : (
        planner.period === 'custom' && (
          <p className="text-lg text-muted">{untitledPlanner(planner, d, lang)}</p>
        )
      )}
      <p className="text-sm text-muted">{c.privacy}</p>
      {!canSave && (
        <p role="alert" className="rounded-lg border border-danger p-3 text-sm text-danger">
          {c.storageUnavailable}
        </p>
      )}
      {before && (
        <p className="rounded-xl bg-sand-soft p-4 text-sm">
          {fmt(
            planner.period === 'ramadan' ? c.before : c.beforeCustom,
            { date: formatDate(planner.startDate, lang) },
            lang,
          )}
        </p>
      )}
      {!before && todayDay === null && (
        <p className="rounded-xl bg-sand-soft p-4 text-sm">
          {planner.period === 'ramadan' ? c.after : c.afterCustom}
        </p>
      )}

      <div>
        <label htmlFor="month-progress" className="tnum text-sm font-medium">
          {fmt(
            planner.period === 'ramadan' ? c.monthProgress : c.totalProgress,
            { done: monthDone, total: monthTotal },
            lang,
          )}
        </label>
        <progress
          id="month-progress"
          className="mt-1 block h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-teal [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-teal"
          max={monthTotal || 1}
          value={monthDone}
        />
      </div>

      <nav aria-label={c.dayPicker} className="min-w-0">
        <ol
          ref={chipsRef}
          className="tnum flex gap-2 overflow-x-auto pb-2 pt-1.5 [scrollbar-width:thin]"
        >
          {planner.days.map((dd) => {
            const total = checklistItemIds(dd).length;
            const complete = total > 0 && doneOf(dd) === total;
            return (
              <li key={dd.day}>
                <button
                  type="button"
                  onClick={() => setCurrent(dd.day)}
                  aria-current={dd.day === current ? 'true' : undefined}
                  aria-label={`${fmt(d.calendar.day, { n: dd.day }, lang)}${dd.day === todayDay ? ` — ${d.calendar.today}` : ''}`}
                  className={[
                    'relative grid size-11 place-items-center rounded-[10px] border text-sm font-semibold',
                    dd.day === current
                      ? 'border-teal bg-teal text-paper'
                      : complete
                        ? 'border-teal bg-teal-soft text-teal-dark'
                        : 'border-line bg-surface text-ink',
                    dd.day === todayDay && dd.day !== current
                      ? 'ring-2 ring-ink/60 ring-offset-2 ring-offset-paper'
                      : '',
                  ].join(' ')}
                >
                  {fmt('{n}', { n: dd.day }, lang)}
                  {complete && (
                    <span className="absolute -end-2 -top-2 rounded-full bg-paper p-0.5">
                      <Star size={14} filled className="text-teal" />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="card p-5" aria-labelledby="day-title">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="btn btn-ghost size-11 p-0"
            onClick={() => setCurrent((n) => Math.max(1, n - 1))}
            disabled={current === 1}
            aria-label={c.previous}
          >
            <ArrowBack />
          </button>
          <div className="text-center">
            <h2 id="day-title" className="text-xl font-semibold">
              {fmt(d.calendar.day, { n: day.day }, lang)}
              {day.day === todayDay && (
                <span className="ms-2 align-middle font-sans text-sm font-normal text-muted">
                  · {d.calendar.today}
                </span>
              )}
            </h2>
            <p className="tnum text-sm text-muted">
              {formatDate(day.date, lang, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost size-11 p-0"
            onClick={() => setCurrent((n) => Math.min(planner.days.length, n + 1))}
            disabled={current === planner.days.length}
            aria-label={c.next}
          >
            <ArrowForward />
          </button>
        </div>

        <p className="mt-3 text-sm text-muted" aria-live="polite">
          {dayIds.length > 0 && doneOf(day) === dayIds.length ? (
            <span className="flex items-center gap-2 font-semibold text-teal-dark">
              <Star size={16} filled className="text-teal" />
              {c.dayComplete}
            </span>
          ) : (
            fmt(c.progress, { done: doneOf(day), total: dayIds.length }, lang)
          )}
        </p>

        <ul className="mt-3 grid gap-1">
          {day.quran && planner.quran && day.quran.isBuffer && (
            <li className="rounded-lg bg-paper px-3 py-2 text-sm text-muted">
              {d.calendar.buffer}
            </li>
          )}
          {dayIds.map((itemId) => {
            const checked = Boolean(progress[progressKey(day.day, itemId)]);
            const { label, detail } = checklistItemLabel(itemId, day, planner, d, lang);
            return (
              <li key={itemId}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-paper">
                  <input
                    type="checkbox"
                    className="check"
                    checked={checked}
                    onChange={(e) => toggle(itemId, e.target.checked)}
                  />
                  <span className={checked ? 'text-muted line-through decoration-1' : ''}>
                    {itemId.startsWith('child:') && detail && (
                      <bdi className="block text-xs font-semibold text-muted no-underline">
                        {detail}
                      </bdi>
                    )}
                    {label}
                    {itemId === 'quran' && detail && (
                      <span className="block text-xs text-muted">{detail}</span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="day-note" className="block text-sm font-semibold">
            {c.note}
          </label>
          <p id="day-note-hint" className="text-sm text-muted">
            {c.noteHint}
          </p>
          <textarea
            id="day-note"
            dir="auto"
            rows={3}
            maxLength={NOTE_MAX}
            className="field-input mt-2 min-h-24 resize-y py-2"
            aria-describedby="day-note-hint"
            value={notes[current] ?? ''}
            onChange={(e) => writeNote(e.target.value)}
          />
        </div>
      </section>

      <Reminders plan={plan} lang={lang} as="h2" />

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-ghost text-sm" onClick={reset}>
          {resetArmed ? c.resetConfirm : c.reset}
        </button>
        <p role="status" className="text-sm text-teal-dark">
          {resetDone ? c.resetDone : ''}
        </p>
      </div>
    </div>
  );
}
