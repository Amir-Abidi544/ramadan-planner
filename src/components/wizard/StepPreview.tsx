import { Reminders } from '../reminders/Reminders';
import { useId, useState } from 'react';
import { getContent } from '../../content';
import { LANGS, fmt, formatDate, localizedPath, t, type Dict, type Lang } from '../../i18n';
import { formatPerPrayer, formatQuranRange, untitledPlanner } from '../../lib/format';
import { buildPlanner } from '../../lib/planner';
import type { Plan } from '../../lib/planSchema';
import { buildShareUrl } from '../../lib/shareLink';
import { Check, Download } from '../ui/icons';

interface Props {
  plan: Plan;
  d: Dict;
  lang: Lang;
  onEdit: () => void;
}

type PdfStatus = 'idle' | 'busy' | 'done' | 'error';

export function StepPreview({ plan, d, lang, onEdit }: Props) {
  const id = useId();
  const p = d.wizard.preview;
  const planner = buildPlanner(plan, getContent(lang), (n) =>
    fmt(d.wizard.who.childLabel, { n }, lang),
  );
  const [pdfLang, setPdfLang] = useState<Lang>(lang);
  const [pdfStatus, setPdfStatus] = useState<PdfStatus>('idle');
  const [includeNames, setIncludeNames] = useState(false);
  const [copied, setCopied] = useState(false);

  const pageBase =
    typeof window === 'undefined' ? '' : `${window.location.origin}${localizedPath(lang)}`;
  const shareUrl = buildShareUrl(pageBase, plan, { includeNames });
  const checklistUrl = buildShareUrl(localizedPath(lang, 'checklist'), plan, {
    includeNames: true,
  });

  async function downloadPdf() {
    setPdfStatus('busy');
    try {
      const { renderPlannerPdf } = await import('../pdf/renderPdf');
      const blob = await renderPlannerPdf(plan, pdfLang);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ramadan-planner-${pdfLang}.pdf`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setPdfStatus('done');
    } catch (error) {
      console.error(error);
      setPdfStatus('error');
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard can be blocked: the link stays selectable in the field below.
      document.getElementById(`${id}-share`)?.focus();
    }
  }

  const range = fmt(
    p.datesRange,
    { start: formatDate(planner.startDate, lang), end: formatDate(planner.endDate, lang) },
    lang,
  );

  return (
    <div className="grid gap-6">
      <div className="card flex flex-wrap items-start justify-between gap-4 p-5">
        <div>
          <p className="font-serif text-2xl font-semibold">
            {/* <bdi> isolates the typed name so it never drags punctuation across in RTL. */}
            {planner.title ? (
              <>
                {p.for.split('{name}')[0]}
                <bdi>{planner.title}</bdi>
                {p.for.split('{name}')[1]}
              </>
            ) : (
              untitledPlanner(planner, d, lang)
            )}
          </p>
          <p className="tnum text-muted">{range}</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onEdit}>
          {p.editPlan}
        </button>
      </div>

      {/* Actions first on mobile: they are what the user came for. */}
      <section className="card p-5" aria-labelledby={`${id}-actions`}>
        <h3 id={`${id}-actions`} className="sr-only">
          {p.download}
        </h3>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor={`${id}-pdflang`} className="block text-sm font-semibold">
              {p.pdfLang}
            </label>
            <select
              id={`${id}-pdflang`}
              className="field-input mt-1 w-44"
              value={pdfLang}
              onChange={(e) => setPdfLang(e.target.value as Lang)}
            >
              {LANGS.map((l) => (
                <option key={l} value={l} lang={l}>
                  {t(l).langNames[l]}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={downloadPdf}
            disabled={pdfStatus === 'busy'}
            aria-describedby={`${id}-pdfstatus`}
          >
            <Download />
            {pdfStatus === 'busy' ? p.generating : p.download}
          </button>
          <a className="btn btn-secondary" href={checklistUrl}>
            {p.openChecklist}
          </a>
          {/* Sits in the row, so it takes no space until there is something to say. */}
          <p id={`${id}-pdfstatus`} role="status" className="self-center text-sm">
            {pdfStatus === 'done' && <span className="text-teal-dark">{p.pdfReady}</span>}
            {pdfStatus === 'error' && <span className="text-danger">{p.pdfError}</span>}
          </p>
        </div>
      </section>

      {planner.quran && (
        <section className="tnum card p-5" aria-labelledby={`${id}-quran`}>
          <h3 id={`${id}-quran`} className="text-xl font-semibold">
            {p.quranTitle}
          </h3>
          <p className="mt-1">
            {fmt(
              p.quranLine,
              {
                khatmas: planner.quran.khatmas,
                pages: planner.quran.pagesPerDay,
                buffer: planner.quran.bufferDays,
              },
              lang,
            )}
          </p>
          <p className="mt-3 text-sm font-semibold">{p.perPrayer}</p>
          <p className="text-sm text-muted">{formatPerPrayer(planner.quran.perPrayer, d, lang)}</p>
        </section>
      )}

      {planner.goals.length > 0 && (
        <section className="card p-5" aria-labelledby={`${id}-goals`}>
          <h3 id={`${id}-goals`} className="text-xl font-semibold">
            {p.goalsTitle}
          </h3>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {planner.goals.map((g) => (
              <li key={g.id} className="flex items-center gap-2">
                <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-muted" />
                {g.label}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby={`${id}-cal`}>
        <h3 id={`${id}-cal`} className="mb-3 text-xl font-semibold">
          {p.calendarTitle}
        </h3>
        <ol className="tnum grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {planner.days.map((day) => (
            <li key={day.day} className="card p-3 text-sm">
              <p className="font-semibold">{fmt(d.calendar.day, { n: day.day }, lang)}</p>
              <p className="text-muted">
                {formatDate(day.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })}
              </p>
              {day.quran && planner.quran && (
                <p className="mt-1">
                  {formatQuranRange(day.quran, planner.quran.khatmas, d, lang)}
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      {planner.children.length > 0 && (
        <section aria-labelledby={`${id}-kids`}>
          <h3 id={`${id}-kids`} className="mb-3 text-xl font-semibold">
            {p.childrenTitle}
          </h3>
          <div className="grid gap-3">
            {planner.children.map((child) => (
              <details key={child.index} className="card p-4">
                <summary className="cursor-pointer font-semibold">
                  <bdi>{child.name}</bdi> · {d.ageGroups[child.group]}
                </summary>
                <ol className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                  {planner.days.map((day) => {
                    const entry = day.children.find((c) => c.child.index === child.index);
                    return (
                      <li key={day.day}>
                        <span className="font-semibold">
                          {fmt(d.calendar.day, { n: day.day }, lang)}
                        </span>{' '}
                        — {entry?.task.label}
                      </li>
                    );
                  })}
                </ol>
              </details>
            ))}
          </div>
        </section>
      )}

      <section className="card grid gap-3 p-5" aria-labelledby={`${id}-sharet`}>
        <h3 id={`${id}-sharet`} className="text-xl font-semibold">
          {p.shareTitle}
        </h3>
        <p className="text-sm text-muted">{p.shareHint}</p>
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="check"
            checked={includeNames}
            onChange={(e) => setIncludeNames(e.target.checked)}
          />
          <span>{p.includeNames}</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <label htmlFor={`${id}-share`} className="sr-only">
            {p.shareLinkLabel}
          </label>
          <input
            id={`${id}-share`}
            className="field-input min-w-0 flex-1 font-mono text-sm"
            dir="ltr"
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button type="button" className="btn btn-secondary" onClick={copyLink}>
            {copied && <Check className="text-teal" />}
            {copied ? p.copied : p.copy}
          </button>
        </div>
        <p role="status" className="sr-only">
          {copied ? p.copied : ''}
        </p>
      </section>

      <Reminders plan={plan} lang={lang} />
    </div>
  );
}
