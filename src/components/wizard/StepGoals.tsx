import { useId } from 'react';
import { QURAN_PLAN_GOAL, forPeriod, type Content } from '../../content';
import { fmt, plural, type Dict, type Lang } from '../../i18n';
import { planDays, type Plan } from '../../lib/planSchema';
import { MAX_KHATMAS, computeQuranPlan } from '../../lib/quranPlan';
import { maxBufferFor } from './StepDate';
import { FieldError, describedBy, errorText, type Errors } from '../ui/fields';

interface Props {
  plan: Plan;
  errors: Errors;
  d: Dict;
  lang: Lang;
  content: Content;
  update: (patch: Partial<Plan>) => void;
}

export function StepGoals({ plan, errors, d, lang, content, update }: Props) {
  const id = useId();
  const w = d.wizard.goals;
  const selected = new Set(plan.goals);
  const goalsErr = errorText(d, errors, 'goals');

  const toggle = (goal: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(goal);
    else next.delete(goal);
    update({ goals: [...next] });
  };

  const totalDays = planDays(plan);
  const maxBuffer = maxBufferFor(totalDays);
  const quran =
    selected.has(QURAN_PLAN_GOAL) && plan.bufferDays <= maxBuffer
      ? computeQuranPlan({ khatmas: plan.khatmas, bufferDays: plan.bufferDays, totalDays })
      : null;

  return (
    <fieldset
      className="grid gap-5"
      aria-describedby={describedBy(`${id}-hint`, goalsErr && `${id}-err`)}
    >
      <legend className="mb-1 text-lg font-semibold">{w.legend}</legend>
      <p id={`${id}-hint`} className="text-sm text-muted">
        {w.hint}
      </p>
      <FieldError id={`${id}-err`} message={goalsErr} />

      <div className="grid items-start gap-4 md:grid-cols-2">
        {content.goals.categories.map((cat) => (
          <fieldset key={cat.id} className="card p-4">
            <legend className="px-1 font-serif text-lg font-semibold">{cat.label}</legend>
            <ul className="grid gap-1">
              {forPeriod(cat.items, plan.period).map((item) => (
                <li key={item.id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 hover:bg-paper">
                    <input
                      type="checkbox"
                      name="goals"
                      value={item.id}
                      className="check"
                      checked={selected.has(item.id)}
                      onChange={(e) => toggle(item.id, e.target.checked)}
                    />
                    <span>{item.label}</span>
                  </label>
                </li>
              ))}
            </ul>

            {cat.id === 'quran' && quran && (
              <div className="mt-3 grid gap-4 border-t border-line pt-4">
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">{w.khatmas}</legend>
                  <div className="flex flex-wrap gap-2">
                    {Array.from({ length: MAX_KHATMAS }, (_, i) => i + 1).map((k) => (
                      <label
                        key={k}
                        className="btn btn-secondary min-h-10 cursor-pointer text-sm has-[:checked]:border-teal has-[:checked]:bg-teal-soft has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-teal"
                      >
                        <input
                          type="radio"
                          name={`${id}-khatmas`}
                          className="sr-only"
                          checked={plan.khatmas === k}
                          onChange={() => update({ khatmas: k })}
                        />
                        {plural(w.khatmaOption, k, lang)}
                      </label>
                    ))}
                  </div>
                  <FieldError id={`${id}-k-err`} message={errorText(d, errors, 'khatmas')} />
                </fieldset>

                <div>
                  <label htmlFor={`${id}-buffer`} className="block text-sm font-semibold">
                    {w.buffer}
                  </label>
                  <p id={`${id}-buffer-hint`} className="text-sm text-muted">
                    {w.bufferHint}
                  </p>
                  <select
                    id={`${id}-buffer`}
                    name="bufferDays"
                    className="field-input mt-1 max-w-[8rem]"
                    value={plan.bufferDays}
                    aria-describedby={`${id}-buffer-hint`}
                    onChange={(e) => update({ bufferDays: Number(e.target.value) })}
                  >
                    {Array.from({ length: maxBuffer + 1 }, (_, i) => (
                      <option key={i} value={i}>
                        {fmt('{n}', { n: i }, lang)}
                      </option>
                    ))}
                  </select>
                  <FieldError id={`${id}-b-err`} message={errorText(d, errors, 'bufferDays')} />
                </div>

                <p
                  className="tnum rounded-lg bg-teal-soft p-3 text-sm text-teal-dark"
                  aria-live="polite"
                >
                  {fmt(
                    w.quranSummary,
                    {
                      pages: quran.pagesPerDay,
                      days: quran.availableDays,
                      perPrayer: Math.ceil(quran.pagesPerDay / 5),
                    },
                    lang,
                  )}
                </p>
              </div>
            )}
          </fieldset>
        ))}
      </div>
    </fieldset>
  );
}
