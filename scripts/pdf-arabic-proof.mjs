/**
 * Arabic PDF proof: renders a one-page PDF with @react-pdf/renderer to check that Arabic text
 * is shaped (letters joined), laid out right-to-left, and that digits and punctuation land in
 * the right place. Run: node scripts/pdf-arabic-proof.mjs [output.pdf]
 * Optional env: AR_REGULAR / AR_BOLD (font file paths), FONT_SIZE (default 14).
 */
import { Document, Font, Page, StyleSheet, Text, View, renderToFile } from '@react-pdf/renderer';
import { createElement as h } from 'react';
import { fileURLToPath } from 'node:url';

const font = (file) => fileURLToPath(new URL(`../public/fonts/${file}`, import.meta.url));

Font.register({
  family: 'Naskh',
  fonts: [
    { src: process.env.AR_REGULAR ?? font('IBMPlexSansArabic-Regular.ttf') },
    { src: process.env.AR_BOLD ?? font('IBMPlexSansArabic-Bold.ttf'), fontWeight: 'bold' },
  ],
});
Font.register({ family: 'Latin', src: font('IBMPlexSansArabic-Regular.ttf') });
Font.registerHyphenationCallback((word) => [word]);

const s = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Naskh', fontSize: Number(process.env.FONT_SIZE ?? 14) },
  label: { fontFamily: 'Latin', fontSize: 9, color: '#555', marginTop: 14 },
  rtl: { textAlign: 'right', direction: 'rtl' },
  row: { flexDirection: 'row-reverse', gap: 8, alignItems: 'center', marginTop: 6 },
  box: { width: 12, height: 12, borderWidth: 1.2, borderColor: '#000' },
});

const samples = [
  ['1. Plain sentence', 'مخطط رمضان للعائلة'],
  ['2. Digits inside Arabic', 'اليوم 12 من رمضان: اقرأ 21 صفحة'],
  ['3. Punctuation at the end', 'هل أنهيت القراءة اليوم؟ نعم، الحمد لله.'],
  ['4. Page range', 'القرآن: ص 43–63'],
  ['5. Mixed Arabic + Latin', 'مخطط رمضان · ramadan-planner.pages.dev'],
  ['6. Lam-alif ligature and taa marbuta', 'لا إله · الصلاة · الزكاة · لأن'],
  ['7. Bold', 'أعمال الخير للأطفال'],
];

const doc = h(
  Document,
  null,
  h(
    Page,
    { size: 'A4', style: s.page },
    ...samples.flatMap(([label, text], i) => [
      h(Text, { key: `l${i}`, style: s.label }, label),
      h(Text, { key: `t${i}`, style: [s.rtl, i === 6 ? { fontWeight: 'bold' } : {}] }, text),
    ]),
    h(Text, { style: s.label }, '8. Checklist row (row-reverse)'),
    h(View, { style: s.row }, h(View, { style: s.box }), h(Text, { style: s.rtl }, 'الإفطار معًا')),
  ),
);

const out = process.argv[2] ?? 'arabic-proof.pdf';
await renderToFile(doc, out);
console.log(`Wrote ${out}`);
