import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { ArrowBack, ArrowForward } from '../ui/icons';
import { getContent } from '../../content';
import { fmt, t, type Lang } from '../../i18n';
import {
  dateSchema,
  emptyPlan,
  fullPlanSchema,
  goalsStepSchema,
  issuesToErrors,
  whoSchema,
  type Plan,
} from '../../lib/planSchema';
import { planFromHash } from '../../lib/shareLink';
import { loadPlan, savePlan } from '../../lib/storage';
import { templateFromHash, type Template } from '../../lib/templates';
import type { Errors } from '../ui/fields';
import { StepDate } from './StepDate';
import { StepGoals } from './StepGoals';
import { StepPreview } from './StepPreview';
import { StepWho } from './StepWho';

const STEP_SCHEMAS = [whoSchema, dateSchema, goalsStepSchema] as const;
const LAST = 3;

export default function Wizard({ lang }: { lang: Lang }) {
  const d = t(lang);
  const content = getContent(lang);
  const [plan, setPlan] = useState<Plan>(emptyPlan);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [showSummary, setShowSummary] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const moved = useRef(false);

  // A shared link opens directly on the preview; otherwise restore the last plan of this device.
  // This must run after hydration (the server-rendered HTML has no access to the browser),
  // so reading browser-only state once in an effect is intended here.
  useEffect(() => {
    // A ready-made plan (#t=…) prefills the wizard and opens the step that needs the visitor.
    const applyTemplate = (template: Template) => {
      moved.current = true;
      setPlan(template.plan);
      setErrors({});
      setShowSummary(false);
      setStep(template.step);
      history.replaceState(null, '', window.location.pathname);
      document.getElementById('planner')?.scrollIntoView({ block: 'start' });
    };
    const onHash = () => {
      const template = templateFromHash(window.location.hash);
      if (template) applyTemplate(template);
    };
    window.addEventListener('hashchange', onHash);

    const template = templateFromHash(window.location.hash);
    if (template) {
      applyTemplate(template);
      return () => window.removeEventListener('hashchange', onHash);
    }
    const fromHash = planFromHash(window.location.hash);
    if (fromHash) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the URL fragment
      setPlan(fromHash);
      setStep(LAST);
      return () => window.removeEventListener('hashchange', onHash);
    }
    const saved = loadPlan();
    if (saved) setPlan(saved);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Move focus to the step title after each step change (not on first render).
  useEffect(() => {
    if (!moved.current) return;
    headingRef.current?.focus();
  }, [step]);

  const update = (patch: Partial<Plan>) => {
    setPlan((prev) => ({ ...prev, ...patch }));
    if (showSummary) setShowSummary(false);
  };

  function goTo(next: number) {
    moved.current = true;
    setErrors({});
    setShowSummary(false);
    setStep(next);
  }

  function onSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const schema = STEP_SCHEMAS[step as 0 | 1 | 2];
    const result = schema.safeParse(plan);
    if (!result.success) {
      setErrors(issuesToErrors(result.error.issues));
      setShowSummary(true);
      // Focus the first invalid field.
      requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      });
      return;
    }
    if (step === LAST - 1) {
      const full = fullPlanSchema.safeParse(plan);
      if (!full.success) {
        setErrors(issuesToErrors(full.error.issues));
        setShowSummary(true);
        return;
      }
      setPlan(full.data);
      savePlan(full.data);
      // Drop a stale shared plan from the address bar.
      if (window.location.hash) history.replaceState(null, '', window.location.pathname);
    }
    goTo(step + 1);
  }

  const total = LAST + 1;

  return (
    <div className="card p-4 sm:p-6 md:p-8">
      <ol className="mb-6 grid grid-cols-4 gap-2" aria-label={d.wizard.title}>
        {d.wizard.steps.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined} className="grid gap-1.5">
            <span
              aria-hidden="true"
              className={`h-1.5 rounded-full ${i <= step ? 'bg-teal' : 'bg-line'}`}
            />
            <span
              className={`max-sm:sr-only text-sm ${i === step ? 'font-semibold text-ink' : 'text-muted'}`}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>

      <p className="text-sm text-muted">{fmt(d.wizard.stepOf, { n: step + 1, total }, lang)}</p>
      <h3 ref={headingRef} tabIndex={-1} className="mb-6 text-2xl font-semibold outline-none">
        {d.wizard.steps[step]}
      </h3>

      {step === LAST ? (
        <StepPreview plan={plan} d={d} lang={lang} onEdit={() => goTo(0)} />
      ) : (
        <form ref={formRef} noValidate onSubmit={onSubmit}>
          {showSummary && (
            <p
              role="alert"
              className="mb-5 rounded-lg border border-danger p-3 font-medium text-danger"
            >
              {d.wizard.errorSummary}
            </p>
          )}

          {step === 0 && <StepWho plan={plan} errors={errors} d={d} lang={lang} update={update} />}
          {step === 1 && (
            <StepDate
              plan={plan}
              errors={errors}
              d={d}
              lang={lang}
              content={content}
              update={update}
            />
          )}
          {step === 2 && (
            <StepGoals
              plan={plan}
              errors={errors}
              d={d}
              lang={lang}
              content={content}
              update={update}
            />
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            {step > 0 ? (
              <button type="button" className="btn btn-secondary" onClick={() => goTo(step - 1)}>
                <ArrowBack />
                {d.wizard.back}
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="btn btn-primary">
              {d.wizard.next}
              <ArrowForward />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
