import { useEffect, useId, useRef, useState } from 'react';
import { getContent, verifiedDhikr } from '../../content';
import { fmt, plural, t, type Lang } from '../../i18n';
import { loadTasbeeh, saveTasbeeh, storageAvailable } from '../../lib/storage';
import {
  TASBEEH_TARGETS,
  increment,
  reset,
  setTarget,
  undo,
  viewOf,
  type TasbeehState,
  type TasbeehTarget,
} from '../../lib/tasbeeh';
import { Reset, Star, Undo } from '../ui/icons';

/** Bead ring geometry, in the 100×100 viewBox of the counter. */
const RADIUS = 45;
/** Angle left free at the top for the ۞ marker, like the leading bead of a misbaha. */
const GAP = 0.34;

/** Centres of `n` beads around the ring, clockwise from just after the top marker. */
function beads(n: number): Array<{ x: number; y: number }> {
  return Array.from({ length: n }, (_, i) => {
    const angle = GAP / 2 + ((2 * Math.PI - GAP) * i) / (n - 1);
    return { x: 50 + RADIUS * Math.sin(angle), y: 50 - RADIUS * Math.cos(angle) };
  });
}
/** Completed rounds drawn as stars; beyond that only the number is shown. */
const MAX_STARS = 9;
const ARABIC = /[\u0600-\u06FF]/;

function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Some browsers expose vibrate but refuse it (iframes, settings): counting still works.
  }
}

/** Rendered with client:only: the count lives in this browser's localStorage only. */
export default function Tasbeeh({ lang }: { lang: Lang }) {
  const d = t(lang);
  const c = d.tasbeeh;
  const id = useId();
  const presets = verifiedDhikr(getContent(lang));

  const [state, setState] = useState<TasbeehState>(loadTasbeeh);
  const [canSave] = useState(storageAvailable);
  const [announce, setAnnounce] = useState('');
  const [resetArmed, setResetArmed] = useState(false);
  const resetTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    saveTasbeeh(state);
  }, [state]);
  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const view = viewOf(state);
  const formatted = fmt('{n}', { n: view.count }, lang);

  function count() {
    const next = increment(state);
    const nextView = viewOf(next);
    setState(next);
    setResetArmed(false);
    if (nextView.roundComplete) {
      setAnnounce(`${c.roundDone} · ${plural(c.rounds, nextView.rounds, lang)}`);
      if (state.vibrate) buzz([60, 40, 60]);
    } else {
      setAnnounce('');
      if (state.vibrate) buzz(8);
    }
  }

  function takeOneBack() {
    setState(undo(state));
    setAnnounce('');
  }

  function resetCount() {
    window.clearTimeout(resetTimer.current);
    if (!resetArmed) {
      setResetArmed(true);
      // Disarm on its own so a later stray tap never wipes the count.
      resetTimer.current = window.setTimeout(() => setResetArmed(false), 4000);
      return;
    }
    setResetArmed(false);
    setState(reset(state));
    setAnnounce(c.resetDone);
  }

  function chooseLabel(label: string) {
    setState({ ...state, label });
  }

  function chooseTarget(target: TasbeehTarget) {
    setState(setTarget(state, target));
    setAnnounce('');
  }

  const stars = Math.min(view.rounds, MAX_STARS);
  const isPreset = presets.some((p) => p.text === state.label);
  const arabicLabel = ARABIC.test(state.label);
  const ring = state.target === null ? [] : beads(state.target);
  const beadR = state.target === 33 ? 2.1 : 1.05;

  return (
    <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12">
      <section
        aria-labelledby={`${id}-counter`}
        className="grid min-w-0 justify-items-center gap-4"
      >
        <h2 id={`${id}-counter`} className="sr-only">
          {c.title}
        </h2>
        {presets.length > 0 && (
          <div
            role="group"
            aria-label={c.presets}
            className="-mx-4 flex w-[calc(100%+2rem)] snap-x gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:w-full lg:grid-cols-3 lg:overflow-visible lg:px-0"
          >
            {presets.map((p) => {
              const selected = state.label === p.text;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => chooseLabel(selected ? '' : p.text)}
                  className="btn btn-secondary min-h-12 shrink-0 snap-start flex-col gap-0 px-4 py-1.5 lg:px-2 aria-pressed:border-teal aria-pressed:bg-teal-soft"
                >
                  <span lang="ar" dir="rtl" className="font-arabic text-base font-semibold">
                    {p.text}
                  </span>
                  {p.transliteration && (
                    <span className="text-xs font-normal text-muted">{p.transliteration}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <p
          className={`min-h-10 text-center text-2xl leading-10 text-ink ${arabicLabel ? 'font-arabic font-semibold' : 'font-serif'}`}
          lang={arabicLabel ? 'ar' : undefined}
          dir="auto"
        >
          {state.label.trim() && <bdi>{state.label}</bdi>}
        </p>

        <button
          type="button"
          onClick={count}
          aria-label={fmt(c.tap, { count: formatted }, lang)}
          className="relative grid aspect-square w-[min(80vw,20rem)] touch-manipulation place-items-center rounded-full bg-surface shadow-[0_1px_2px_rgb(31_42_46/0.06),0_12px_32px_-16px_rgb(31_42_46/0.22)] transition-transform duration-100 select-none focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-teal active:scale-[0.98]"
        >
          {/* A misbaha drawn as the ring: one bead per count, filled as you go. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="icon-dir absolute inset-0 size-full"
          >
            {state.target === null ? (
              <circle
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                strokeWidth="1"
                className="stroke-line"
              />
            ) : (
              ring.map((b, i) => (
                <circle
                  key={i}
                  cx={b.x}
                  cy={b.y}
                  r={beadR}
                  className={`transition-colors duration-150 ${i < view.count ? 'fill-teal' : 'fill-line'}`}
                />
              ))
            )}
            <g transform="translate(50 5) scale(0.3) translate(-12 -12)">
              <path
                d="M5.5 5.5h13v13h-13z M12 2.8L21.2 12 12 21.2 2.8 12z"
                strokeWidth="2"
                strokeLinejoin="round"
                className={`transition-colors duration-150 ${view.roundComplete ? 'fill-teal stroke-teal' : 'fill-surface stroke-muted'}`}
              />
            </g>
          </svg>
          <span className="relative grid justify-items-center gap-2" aria-hidden="true">
            <span className="tnum font-serif text-7xl leading-none text-ink">{formatted}</span>
            <span className="tnum min-h-5 text-sm text-muted">
              {state.target !== null && fmt(c.of, { target: state.target }, lang)}
            </span>
          </span>
        </button>

        <div className="grid min-h-12 justify-items-center gap-1">
          {view.rounds > 0 && (
            <p className="tnum flex items-center gap-2 text-sm text-ink">
              <span className="flex items-center gap-1 text-teal" aria-hidden="true">
                {Array.from({ length: stars }, (_, i) => (
                  <Star key={i} size={14} filled />
                ))}
              </span>
              {plural(c.rounds, view.rounds, lang)}
            </p>
          )}
          {state.target !== null && state.total > 0 && (
            <p className="tnum text-sm text-muted">{fmt(c.total, { n: state.total }, lang)}</p>
          )}
        </div>
        <p role="status" className="sr-only">
          {announce}
        </p>

        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="btn btn-secondary min-h-10 text-sm"
            onClick={takeOneBack}
            disabled={state.total === 0}
          >
            <Undo />
            {c.undo}
          </button>
          <button
            type="button"
            className="btn btn-ghost min-h-10 text-sm"
            onClick={resetCount}
            disabled={state.total === 0 && !resetArmed}
          >
            <Reset />
            {resetArmed ? c.resetConfirm : c.reset}
          </button>
        </div>
      </section>

      <div className="grid gap-4">
        <section aria-labelledby={`${id}-settings`} className="card grid gap-6 p-5">
          <h2 id={`${id}-settings`} className="text-xl font-semibold">
            {c.settings}
          </h2>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{c.target}</legend>
            <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
              {[...TASBEEH_TARGETS, null].map((target) => (
                <label
                  key={target ?? 'none'}
                  className="btn btn-secondary tnum min-h-10 cursor-pointer px-3 text-sm has-[:checked]:border-teal has-[:checked]:bg-teal-soft has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-teal"
                >
                  <input
                    type="radio"
                    name={`${id}-target`}
                    className="sr-only"
                    checked={state.target === target}
                    onChange={() => chooseTarget(target)}
                  />
                  {target === null ? c.noTarget : fmt('{n}', { n: target }, lang)}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor={`${id}-label`} className="block text-sm font-semibold">
              {c.label}
            </label>
            <p id={`${id}-label-hint`} className="text-sm text-muted">
              {c.labelHint}
            </p>
            <input
              id={`${id}-label`}
              type="text"
              dir="auto"
              maxLength={80}
              autoComplete="off"
              className="field-input mt-2"
              aria-describedby={`${id}-label-hint`}
              // A chosen phrase already shows above the counter: the field only holds your own text.
              value={isPreset ? '' : state.label}
              onChange={(e) => chooseLabel(e.target.value)}
            />
          </div>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="check mt-0.5"
              checked={state.vibrate}
              onChange={(e) => setState({ ...state, vibrate: e.target.checked })}
              aria-describedby={`${id}-vibrate-hint`}
            />
            <span>
              <span className="block text-sm font-semibold">{c.vibrate}</span>
              <span id={`${id}-vibrate-hint`} className="block text-sm text-muted">
                {c.vibrateHint}
              </span>
            </span>
          </label>
        </section>

        {canSave && <p className="text-sm text-muted">{c.privacy}</p>}
      </div>
    </div>
  );
}
