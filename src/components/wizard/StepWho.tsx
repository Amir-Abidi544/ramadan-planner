import { useId } from 'react';
import { Plus } from '../ui/icons';
import { fmt, type Dict, type Lang } from '../../i18n';
import { MAX_AGE, MAX_CHILDREN, MIN_AGE, type Plan } from '../../lib/planSchema';
import { FieldError, describedBy, errorText, type Errors } from '../ui/fields';

interface Props {
  plan: Plan;
  errors: Errors;
  d: Dict;
  lang: Lang;
  update: (patch: Partial<Plan>) => void;
}

const AGES = Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => MIN_AGE + i);

export function StepWho({ plan, errors, d, lang, update }: Props) {
  const id = useId();
  const w = d.wizard.who;

  const setChild = (index: number, patch: Partial<Plan['children'][number]>) =>
    update({ children: plan.children.map((c, i) => (i === index ? { ...c, ...patch } : c)) });

  const setMode = (mode: Plan['mode']) =>
    update({
      mode,
      children:
        mode === 'family' && plan.children.length === 0 ? [{ name: '', age: 7 }] : plan.children,
    });

  const childrenError = errorText(d, errors, 'children');

  return (
    <div className="grid gap-8">
      <fieldset>
        <legend className="sr-only">{w.legend}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['adult', 'family'] as const).map((mode) => (
            <label
              key={mode}
              className="card flex cursor-pointer items-start gap-3 p-4 has-[:checked]:border-teal has-[:checked]:bg-teal-soft has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-teal"
            >
              <input
                type="radio"
                name={`${id}-mode`}
                value={mode}
                checked={plan.mode === mode}
                onChange={() => setMode(mode)}
                className="mt-1 size-5 accent-teal"
              />
              <span>
                <span className="block font-semibold">{mode === 'adult' ? w.adult : w.family}</span>
                <span className="block text-sm text-muted">
                  {mode === 'adult' ? w.adultHint : w.familyHint}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${id}-name`} className="block font-semibold">
          {w.plannerName}
        </label>
        <p id={`${id}-name-hint`} className="mb-2 text-sm text-muted">
          {w.plannerNameHint}
        </p>
        <input
          id={`${id}-name`}
          name="plannerName"
          className="field-input"
          value={plan.plannerName}
          maxLength={40}
          autoComplete="off"
          aria-invalid={errors.plannerName ? true : undefined}
          aria-describedby={describedBy(`${id}-name-hint`, errors.plannerName && `${id}-name-err`)}
          onChange={(e) => update({ plannerName: e.target.value })}
        />
        <FieldError id={`${id}-name-err`} message={errorText(d, errors, 'plannerName')} />
      </div>

      {plan.mode === 'family' && (
        <fieldset
          aria-describedby={describedBy(`${id}-kids-hint`, childrenError && `${id}-kids-err`)}
        >
          <legend className="text-lg font-semibold">{w.children}</legend>
          <p id={`${id}-kids-hint`} className="mb-3 text-sm text-muted">
            {w.childrenHint}
          </p>
          <ol className="grid gap-3">
            {plan.children.map((child, i) => {
              const base = `${id}-child-${i}`;
              const nameErr = errorText(d, errors, `children.${i}.name`);
              const ageErr = errorText(d, errors, `children.${i}.age`);
              const label = fmt(w.childLabel, { n: i + 1 }, lang);
              return (
                <li key={i} className="card p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-semibold" id={`${base}-label`}>
                      {label}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost min-h-10 text-sm"
                      onClick={() => update({ children: plan.children.filter((_, j) => j !== i) })}
                    >
                      {fmt(w.removeChild, { n: i + 1 }, lang)}
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
                    <div>
                      <label htmlFor={`${base}-name`} className="block text-sm font-medium">
                        {w.childName}
                      </label>
                      <input
                        id={`${base}-name`}
                        name={`children.${i}.name`}
                        className="field-input mt-1"
                        value={child.name}
                        maxLength={30}
                        autoComplete="off"
                        aria-invalid={nameErr ? true : undefined}
                        aria-describedby={describedBy(nameErr && `${base}-name-err`)}
                        onChange={(e) => setChild(i, { name: e.target.value })}
                      />
                      <FieldError id={`${base}-name-err`} message={nameErr} />
                    </div>
                    <div>
                      <label htmlFor={`${base}-age`} className="block text-sm font-medium">
                        {w.childAge}
                      </label>
                      <select
                        id={`${base}-age`}
                        name={`children.${i}.age`}
                        className="field-input mt-1"
                        value={child.age}
                        aria-invalid={ageErr ? true : undefined}
                        aria-describedby={describedBy(ageErr && `${base}-age-err`)}
                        onChange={(e) => setChild(i, { age: Number(e.target.value) })}
                      >
                        {AGES.map((a) => (
                          <option key={a} value={a}>
                            {fmt('{n}', { n: a }, lang)}
                          </option>
                        ))}
                      </select>
                      <FieldError id={`${base}-age-err`} message={ageErr} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          <FieldError id={`${id}-kids-err`} message={childrenError} />
          {plan.children.length < MAX_CHILDREN && (
            <button
              type="button"
              className="btn btn-secondary mt-3"
              onClick={() => update({ children: [...plan.children, { name: '', age: 7 }] })}
            >
              <Plus />
              {w.addChild}
            </button>
          )}
        </fieldset>
      )}
    </div>
  );
}
