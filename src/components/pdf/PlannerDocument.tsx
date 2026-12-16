import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { Content } from '../../content';
import { fmt, formatDate, plural, type Dict, type Lang } from '../../i18n';
import { formatPerPrayer, formatQuranRange, plannerTitle } from '../../lib/format';
import type { Planner, PlannerDay } from '../../lib/planner';

/**
 * Printable A4 planner. Black, white and greys only, so it prints well on any printer.
 * Arabic: right-aligned text with `direction: 'rtl'` and mirrored rows (row-reverse).
 */

export const PDF_FONT = 'PlexArabic';

const INK = '#000000';
const GREY = '#555555';
const LINE = '#9a9a9a';
const FILL = '#f1f1f1';
/** A4 height in PDF points. */
const A4_HEIGHT = 841.89;

interface Props {
  planner: Planner;
  content: Content;
  d: Dict;
  lang: Lang;
  /** Private daily notes from the checklist, by day number. */
  notes?: Record<number, string>;
}

export function PlannerDocument({ planner, content, d, lang, notes = {} }: Props) {
  const noted = planner.days.filter((day) => notes[day.day]?.trim());
  const rtl = lang === 'ar';
  const row = rtl ? ('row-reverse' as const) : ('row' as const);
  const align = rtl ? ('right' as const) : ('left' as const);
  const s = makeStyles(rtl);
  const title = plannerTitle(planner, d, lang);
  const range = fmt(
    d.wizard.preview.datesRange,
    { start: formatDate(planner.startDate, lang), end: formatDate(planner.endDate, lang) },
    lang,
  );
  const verified = content.texts.items.filter((x) => x.verified);

  const footer = (
    <View style={[s.footer, { flexDirection: row }]} fixed>
      <Text style={s.small}>{d.pdf.footer}</Text>
      <Text style={s.small} render={({ pageNumber }) => fmt(d.pdf.page, { n: pageNumber }, lang)} />
    </View>
  );

  return (
    <Document title={title} language={lang} creator="Ramadan Planner" producer="Ramadan Planner">
      {/* 1. Overview */}
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>{title}</Text>
        <Text style={[s.muted, { textAlign: align }]}>{range}</Text>
        <View style={s.rule} />

        {planner.quran && (
          <View style={s.box} wrap={false}>
            <Text style={s.h2}>{d.wizard.preview.quranTitle}</Text>
            <Text style={s.text}>
              {fmt(
                d.wizard.preview.quranLine,
                {
                  khatmas: planner.quran.khatmas,
                  pages: planner.quran.pagesPerDay,
                  buffer: planner.quran.bufferDays,
                },
                lang,
              )}
            </Text>
            <View style={[s.prayerRow, { flexDirection: row }]}>
              {planner.quran.perPrayer.map((n, i) => (
                <View key={i} style={s.prayerCell}>
                  <Text style={s.prayerName}>{d.prayers[i]}</Text>
                  <Text style={s.prayerPages}>{fmt('{n}', { n }, lang)}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {planner.goals.length > 0 && (
          <View style={s.box} wrap={false}>
            <Text style={s.h2}>{d.wizard.preview.goalsTitle}</Text>
            {planner.goals.map((g) => (
              <View key={g.id} style={[s.check, { flexDirection: row }]}>
                <View style={s.checkbox} />
                <Text style={s.text}>{g.label}</Text>
              </View>
            ))}
          </View>
        )}

        {planner.children.length > 0 && (
          <View style={s.box} wrap={false}>
            <Text style={s.h2}>{d.wizard.preview.childrenTitle}</Text>
            {planner.children.map((c) => (
              <Text key={c.index} style={s.text}>
                {c.name} · {plural(d.pdf.childAge, c.age, lang, { age: c.age })}
              </Text>
            ))}
          </View>
        )}

        {verified.map((v) => (
          <View key={v.id} style={s.box} wrap={false}>
            <Text style={s.text}>{v.text}</Text>
            <Text style={s.small}>{v.sourceRef}</Text>
          </View>
        ))}

        <View style={s.notice} wrap={false}>
          <Text style={s.small}>{d.health}</Text>
          <Text style={[s.small, { marginTop: 4 }]}>{d.disclaimerShort}</Text>
        </View>
        {footer}
      </Page>

      {/* 2. Calendar: rows never split across pages, header repeated on each page */}
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>
          {planner.period === 'ramadan' ? d.pdf.calendar : d.pdf.calendarCustom}
        </Text>
        <View style={[s.tableHead, { flexDirection: row }]} fixed>
          <Text style={[s.th, s.colDay]}>{d.pdf.dayCol}</Text>
          <Text style={[s.th, s.colDate]}>{d.pdf.dateCol}</Text>
          {planner.quran && <Text style={[s.th, s.colQuran]}>{d.pdf.quranCol}</Text>}
          <Text style={[s.th, s.colTasks]}>{d.pdf.tasksCol}</Text>
        </View>
        {planner.days.map((day) => (
          <CalendarRow
            key={day.day}
            day={day}
            planner={planner}
            d={d}
            lang={lang}
            s={s}
            row={row}
          />
        ))}
        {footer}
      </Page>

      {/* 3. One page per child */}
      {planner.children.map((child) => {
        const half = Math.ceil(planner.days.length / 2);
        const columns = [planner.days.slice(0, half), planner.days.slice(half)];
        return (
          <Page key={child.index} size="A4" style={s.page}>
            <Text style={s.h1}>{fmt(d.pdf.childTitle, { name: child.name }, lang)}</Text>
            <Text style={[s.muted, { textAlign: align }]}>
              {plural(d.pdf.childAge, child.age, lang, { age: child.age })} ·{' '}
              {d.ageGroups[child.group]}
            </Text>
            <View style={s.rule} />
            <View style={{ flexDirection: row, gap: 16 }}>
              {columns.map((col, ci) => (
                <View key={ci} style={{ flex: 1 }}>
                  {col.map((day) => {
                    const entry = day.children.find((c) => c.child.index === child.index);
                    return (
                      <View key={day.day} style={[s.kidRow, { flexDirection: row }]} wrap={false}>
                        <View style={[s.checkbox, s.bigBox]} />
                        <View style={{ flex: 1 }}>
                          <Text style={s.small}>
                            {fmt(d.calendar.day, { n: day.day }, lang)} ·{' '}
                            {formatDate(day.date, lang, { day: 'numeric', month: 'short' })}
                          </Text>
                          <Text style={s.text}>{entry?.task.label}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
            {footer}
          </Page>
        );
      })}

      {/* 4. Notes written in the checklist, only when there are some */}
      {noted.length > 0 && (
        <Page size="A4" style={s.page}>
          <Text style={s.h1}>{d.pdf.notesTitle}</Text>
          {noted.map((day) => (
            <View key={day.day} style={s.box} wrap={false}>
              <Text style={[s.small, { textAlign: align }]}>
                {fmt(d.calendar.day, { n: day.day }, lang)} ·{' '}
                {formatDate(day.date, lang, { day: 'numeric', month: 'long' })}
              </Text>
              <Text style={[s.text, { textAlign: align }]}>{notes[day.day]}</Text>
            </View>
          ))}
          {footer}
        </Page>
      )}
    </Document>
  );
}

function CalendarRow({
  day,
  planner,
  d,
  lang,
  s,
  row,
}: {
  day: PlannerDay;
  planner: Planner;
  d: Dict;
  lang: Lang;
  s: ReturnType<typeof makeStyles>;
  row: 'row' | 'row-reverse';
}) {
  return (
    <View style={[s.tr, { flexDirection: row }]} wrap={false}>
      <Text style={[s.td, s.colDay, s.bold]}>{fmt('{n}', { n: day.day }, lang)}</Text>
      <Text style={[s.td, s.colDate]}>
        {formatDate(day.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })}
      </Text>
      {planner.quran && day.quran && (
        <View style={[s.td, s.colQuran]}>
          <View style={[s.check, { flexDirection: row }]}>
            {!day.quran.isBuffer && day.quran.pages > 0 && <View style={s.checkbox} />}
            <Text style={s.cell}>
              {formatQuranRange(day.quran, planner.quran.khatmas, d, lang)}
            </Text>
          </View>
          {day.quran.pages > 0 && (
            <Text style={s.tiny}>{formatPerPrayer(day.quran.perPrayer, d, lang)}</Text>
          )}
        </View>
      )}
      <View style={[s.td, s.colTasks, { flexDirection: row, flexWrap: 'wrap', columnGap: 8 }]}>
        {day.goals.map((g) => (
          <View key={g.id} style={[s.check, { flexDirection: row }]}>
            <View style={s.checkbox} />
            <Text style={s.cell}>{g.label}</Text>
          </View>
        ))}
        {day.children.map((c) => (
          <View key={`c${c.child.index}`} style={[s.check, { flexDirection: row }]}>
            <View style={s.checkbox} />
            <Text style={s.cell}>
              {c.child.name} — {c.task.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function makeStyles(rtl: boolean) {
  const align = rtl ? ('right' as const) : ('left' as const);
  const direction = rtl ? ('rtl' as const) : ('ltr' as const);
  const text = { textAlign: align, direction };
  return StyleSheet.create({
    page: {
      fontFamily: PDF_FONT,
      fontSize: 10,
      color: INK,
      paddingTop: 36,
      paddingBottom: 48,
      paddingHorizontal: 36,
      lineHeight: rtl ? 1.6 : 1.4,
    },
    h1: { ...text, fontSize: 20, fontWeight: 'bold', lineHeight: 1.3, marginBottom: 8 },
    h2: { ...text, fontSize: 13, fontWeight: 'bold', marginBottom: 6 },
    text: { ...text, fontSize: 10.5 },
    muted: { ...text, color: GREY, fontSize: 10.5 },
    small: { ...text, fontSize: 8.5, color: GREY },
    tiny: { ...text, fontSize: 7, color: GREY, marginTop: 1 },
    cell: { ...text, fontSize: 8.5 },
    bold: { fontWeight: 'bold' },
    rule: { borderBottomWidth: 1, borderBottomColor: LINE, marginVertical: 12 },
    box: { borderWidth: 1, borderColor: LINE, borderRadius: 6, padding: 12, marginBottom: 12 },
    notice: { marginTop: 'auto', backgroundColor: FILL, borderRadius: 6, padding: 10 },
    prayerRow: { marginTop: 8, gap: 6 },
    prayerCell: {
      flex: 1,
      borderWidth: 1,
      borderColor: LINE,
      borderRadius: 4,
      paddingVertical: 4,
      alignItems: 'center',
    },
    prayerName: { fontSize: 8.5, color: GREY },
    prayerPages: { fontSize: 13, fontWeight: 'bold' },
    check: { alignItems: 'center', gap: 4, marginVertical: 1.5 },
    checkbox: { width: 8, height: 8, borderWidth: 1, borderColor: INK, borderRadius: 1.5 },
    bigBox: { width: 11, height: 11 },
    tableHead: {
      marginTop: 8,
      backgroundColor: FILL,
      borderBottomWidth: 1,
      borderBottomColor: INK,
    },
    th: { ...text, fontSize: 8.5, fontWeight: 'bold', padding: 4 },
    tr: { borderBottomWidth: 0.75, borderBottomColor: LINE, minHeight: 22 },
    td: { ...text, fontSize: 8.5, padding: 4 },
    colDay: { width: '8%' },
    colDate: { width: '16%' },
    colQuran: { width: '22%' },
    colTasks: { flex: 1 },
    kidRow: {
      alignItems: 'center',
      gap: 6,
      paddingVertical: 4,
      borderBottomWidth: 0.5,
      borderBottomColor: LINE,
    },
    // Anchored from the top: react-pdf misplaces fixed elements positioned with `bottom`.
    footer: {
      position: 'absolute',
      top: A4_HEIGHT - 30,
      left: 36,
      right: 36,
      justifyContent: 'space-between',
    },
  });
}
