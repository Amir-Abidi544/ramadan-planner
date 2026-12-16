/**
 * Loaded only when the user clicks "Download the PDF" (dynamic import), so the PDF engine
 * and the font never weigh on the first page load. Everything runs in the browser.
 */
import { Font, pdf } from '@react-pdf/renderer';
import { createElement } from 'react';
import { getContent } from '../../content';
import { fmt, t, type Lang } from '../../i18n';
import { loadNotes, planId } from '../../lib/storage';
import { buildPlanner } from '../../lib/planner';
import type { Plan } from '../../lib/planSchema';
import { PDF_FONT, PlannerDocument } from './PlannerDocument';

let fontsRegistered = false;

/**
 * IBM Plex Sans Arabic covers Arabic and Latin (incl. French accents), so one family serves
 * every language. It was chosen after the Arabic proof (see README): its dots and marks are
 * positioned correctly by react-pdf, unlike Noto Naskh Arabic.
 */
export function registerFonts(baseUrl: string): void {
  if (fontsRegistered) return;
  Font.register({
    family: PDF_FONT,
    fonts: [
      { src: new URL('/fonts/IBMPlexSansArabic-Regular.ttf', baseUrl).href },
      { src: new URL('/fonts/IBMPlexSansArabic-Bold.ttf', baseUrl).href, fontWeight: 'bold' },
    ],
  });
  // No automatic hyphenation: it would split Arabic words and look wrong in French.
  Font.registerHyphenationCallback((word) => [word]);
  fontsRegistered = true;
}

export async function renderPlannerPdf(plan: Plan, lang: Lang): Promise<Blob> {
  registerFonts(window.location.origin);
  const d = t(lang);
  const content = getContent(lang);
  const planner = buildPlanner(plan, content, (n) => fmt(d.wizard.who.childLabel, { n }, lang));
  // Daily notes written in the checklist on this device are printed on a last page.
  const notes = loadNotes(planId(plan));
  const doc = createElement(PlannerDocument, { planner, content, d, lang, notes });
  // pdf() expects a <Document> element; PlannerDocument returns one.
  return pdf(doc as Parameters<typeof pdf>[0]).toBlob();
}
