import { useId } from 'react';
import { forPeriod, type Content } from '../../content';
import { fmt, formatDate, type Dict, type Lang } from '../../i18n';
import { RAMADAN_DAYS, addDays, isValidISODate } from '../../lib/dates';
import {
  MAX_DAYS,
  MAX_YEAR,
  MIN_DAYS,
  MIN_YEAR,
  planDays,
  type Period,
  type Plan,
} from '../../lib/planSchema';
import { MAX_BUFFER_DAYS } from '../../lib/quranPlan';
import { FieldError, describedBy, errorText, type Errors } from '../ui/fields';
import { Moon } from '../ui/icons';

interface Props {
  plan: Plan;
  errors: Errors;
  d: Dict;
  lang: Lang;
  content: Content;
  update: (patch: Partial<Plan>) => void;
}

/** Highest buffer allowed for a number of days (at least one reading day must remain). */
export function maxBufferFor(days: number): number {
  return Math.min(MAX_BUFFER_DAYS, days - 1);
}

export function StepDate({ plan, errors, d, lang, content, update }: Props) {
  const id = useId();
  const w = d.wizard.date;
  const err = errorText(d, errors, 'startDate');
  const daysErr = errorText(d, errors, 'days');
  const valid = isValidISODate(plan.startDate);
  const ramadan = plan.period === 'ramadan';
  const total = planDays(plan);

  const choosePeriod = (period: Period) => {
    // Ramadan-only goals (iftar, tarawih…) are not offered for another period: drop them.
    const allowed = new Set(
      forPeriod(
        content.goals.categories.flatMap((c) => c.items),
        period,
      ).map((g) => g.id),
    );
    update({
      period,
      goals: plan.goals.filter((g) => allowed.has(g)),
      bufferDays: Math.min(
        plan.bufferDays,
        maxBufferFor(period === 'ramadan' ? RAMADAN_DAYS : plan.days),
      ),
    });
  };

  const setDays = (raw: string) => {
    const days = raw === '' ? Number.NaN : Number(raw);
    const patch: Partial<Plan> = { days };
    if (Number.isInteger(days) && days >= MIN_DAYS && days <= MAX_DAYS) {
      patch.bufferDays = Math.min(plan.bufferDays, maxBufferFor(days));
    }
    update(patch);
  };

  const periods = [
    { value: 'ramadan' as const, label: w.periodRamadan, hint: w.periodRamadanHint },
    { value: 'custom' as const, label: w.periodCustom, hint: w.periodCustomHint },
  ];

  return (
    <div className="grid gap-5">
      <fieldset>
        <legend className="mb-2 text-lg font-semibold">{w.periodLegend}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {periods.map((p) => (
            <label
              key={p.value}
              className="card flex cursor-pointer items-start gap-3 p-4 has-[:checked]:border-teal has-[:checked]:bg-teal-soft has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-teal"
            >
              <input
                type="radio"
                name={`${id}-period`}
                value={p.value}
                className="mt-1 size-4 accent-teal"
                checked={plan.period === p.value}
                onChange={() => choosePeriod(p.value)}
              />
              <span>
                <span className="block font-semibold">{p.label}</span>
                <span className="block text-sm text-muted">{p.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {!ramadan && (
        <div>
          <label htmlFor={`${id}-days`} className="block font-semibold">
            {w.daysLabel}
          </label>
          <p id={`${id}-days-hint`} className="mb-2 text-sm text-muted">
            {w.daysHint}
          </p>
          <input
            id={`${id}-days`}
            name="days"
            type="number"
            inputMode="numeric"
            min={MIN_DAYS}
            max={MAX_DAYS}
            required
            className="field-input tnum max-w-[8rem]"
            value={Number.isNaN(plan.days) ? '' : plan.days}
            aria-invalid={daysErr ? true : undefined}
            aria-describedby={describedBy(`${id}-days-hint`, daysErr && `${id}-days-err`)}
            onChange={(e) => setDays(e.target.value)}
          />
          <FieldError id={`${id}-days-err`} message={daysErr} />
        </div>
      )}

      <div>
        <label htmlFor={`${id}-date`} className="block font-semibold">
          {ramadan ? w.label : w.labelCustom}
        </label>
        <p id={`${id}-hint`} className="mb-2 text-sm text-muted">
          {ramadan ? w.hint : w.hintCustom}
        </p>
        <input
          id={`${id}-date`}
          name="startDate"
          type="date"
          required
          min={`${MIN_YEAR}-01-01`}
          max={`${MAX_YEAR}-12-31`}
          className="field-input max-w-xs"
          value={plan.startDate}
          aria-invalid={err ? true : undefined}
          aria-describedby={describedBy(`${id}-hint`, ramadan && `${id}-moon`, err && `${id}-err`)}
          onChange={(e) => update({ startDate: e.target.value })}
        />
        <FieldError id={`${id}-err`} message={err} />
      </div>

      {ramadan && (
        <p id={`${id}-moon`} className="flex gap-3 rounded-xl bg-sand-soft p-4 text-sm text-ink">
          <Moon className="mt-0.5 text-muted" />
          <span>{w.moonNote}</span>
        </p>
      )}

      {valid && Number.isInteger(total) && total >= MIN_DAYS && total <= MAX_DAYS && (
        <div className="card p-4" aria-live="polite">
          <p className="tnum font-semibold">
            {fmt(
              w.range,
              {
                start: formatDate(plan.startDate, lang),
                end: formatDate(addDays(plan.startDate, total - 1), lang),
              },
              lang,
            )}
          </p>
          {ramadan && <p className="text-sm text-muted">{w.lastDayNote}</p>}
        </div>
      )}
    </div>
  );
}
