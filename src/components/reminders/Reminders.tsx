import { useId, useState } from 'react';
import { SITE_URL } from '../../config';
import { fmt, localizedPath, t, type Lang } from '../../i18n';
import { buildCalendar, isValidTime } from '../../lib/ics';
import { planDays, type Plan } from '../../lib/planSchema';
import { planId } from '../../lib/storage';
import { Check, Download } from '../ui/icons';

interface Props {
  plan: Plan;
  lang: Lang;
  /** Heading level that fits the page around it. */
  as?: 'h2' | 'h3';
}

/**
 * Daily reminders through the person's own calendar app (.ics file). The file is built
 * here and only downloaded: no server, no account, nothing about the plan leaves the device
 * apart from what the person chooses to import into their calendar.
 */
export function Reminders({ plan, lang, as: Heading = 'h3' }: Props) {
  const d = t(lang);
  const r = d.reminders;
  const id = useId();
  const [checklist, setChecklist] = useState({ on: true, time: '21:00' });
  const [tasbih, setTasbih] = useState({ on: true, time: '17:00' });
  const [status, setStatus] = useState<'idle' | 'done' | 'none' | 'time'>('idle');

  function download() {
    const chosen = [
      checklist.on && {
        id: 'checklist',
        time: checklist.time,
        title: r.eventChecklist,
        description: fmt(
          r.eventChecklistDesc,
          { url: new URL(localizedPath(lang, 'checklist'), SITE_URL).href },
          lang,
        ),
      },
      tasbih.on && {
        id: 'tasbih',
        time: tasbih.time,
        title: r.eventTasbih,
        description: fmt(
          r.eventTasbihDesc,
          { url: new URL(localizedPath(lang, 'tasbeeh'), SITE_URL).href },
          lang,
        ),
      },
    ].filter((x) => x !== false);
    if (chosen.length === 0) {
      setStatus('none');
      return;
    }
    if (chosen.some((x) => !isValidTime(x.time))) {
      setStatus('time');
      return;
    }

    const ics = buildCalendar({
      startDate: plan.startDate,
      days: planDays(plan),
      reminders: chosen,
      planKey: planId(plan),
    });
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = r.fileName;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setStatus('done');
  }

  const rows = [
    { key: 'checklist', label: r.checklist, value: checklist, set: setChecklist },
    { key: 'tasbih', label: r.tasbih, value: tasbih, set: setTasbih },
  ];
  const isError = status === 'none' || status === 'time';
  const message = { idle: '', done: r.done, none: r.noneSelected, time: r.timeInvalid }[status];

  return (
    <section className="card grid gap-4 p-5" aria-labelledby={`${id}-title`}>
      <div>
        <Heading id={`${id}-title`} className="text-xl font-semibold">
          {r.title}
        </Heading>
        <p className="mt-1 text-sm text-muted">{r.intro}</p>
      </div>

      <ul className="grid gap-3">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-3">
            <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="check"
                checked={row.value.on}
                onChange={(e) => {
                  row.set({ ...row.value, on: e.target.checked });
                  setStatus('idle');
                }}
              />
              <span className="font-medium">{row.label}</span>
            </label>
            <span className="flex items-center gap-2 text-sm text-muted">
              <span aria-hidden="true">{r.at}</span>
              <input
                type="time"
                step={300}
                className="field-input tnum w-32 shrink-0 px-2"
                disabled={!row.value.on}
                value={row.value.time}
                onChange={(e) => {
                  row.set({ ...row.value, time: e.target.value });
                  setStatus('idle');
                }}
                aria-label={fmt(r.timeOf, { name: row.label }, lang)}
              />
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" onClick={download}>
          {status === 'done' ? <Check /> : <Download />}
          {r.download}
        </button>
        <p role="status" className={`text-sm ${isError ? 'text-danger' : 'text-teal-dark'}`}>
          {message}
        </p>
      </div>
      <p className="text-sm text-muted">{r.help}</p>
    </section>
  );
}
