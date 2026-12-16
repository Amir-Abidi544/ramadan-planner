/**
 * Renders the Open Graph images (1200×630) for each language into public/og/.
 *   npx astro preview --port 4330   (serves /fonts)
 *   node scripts/make-og.mjs [baseUrl]
 */
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const base = process.argv[2] ?? 'http://localhost:4330';
await mkdir('public/og', { recursive: true });

const langs = ['fr', 'ar', 'en'];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });

for (const lang of langs) {
  const d = JSON.parse(await readFile(`src/i18n/${lang}.json`, 'utf8'));
  const rtl = lang === 'ar';
  const points = d.hero.points.map((p) => `<li>${p}</li>`).join('');
  const star = (size, color) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><g fill="none" stroke="${color}" stroke-width="1.25" stroke-linejoin="round"><path d="M5.5 5.5h13v13h-13z"/><path d="M12 2.8L21.2 12 12 21.2 2.8 12z"/></g></svg>`;
  await page.setContent(`<!doctype html>
<html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><style>
@font-face { font-family: Plex; src: url(${base}/fonts/IBMPlexSansArabic-Regular.ttf); font-weight: 400; }
@font-face { font-family: Plex; src: url(${base}/fonts/IBMPlexSansArabic-Bold.ttf); font-weight: 700; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #faf7f2; color: #1f2a2e; font-family: Plex, sans-serif;
  padding: 64px 72px; display: grid; grid-template-columns: 1fr 300px; gap: 48px; align-items: center; }
.brand { display: flex; align-items: center; gap: 14px; font-size: 28px; font-weight: 700; color: #0f5e5a; }
h1 { font-size: ${rtl ? 60 : 56}px; line-height: 1.2; margin-top: 28px; font-weight: 700; }
ul { margin-top: 28px; padding: 0; list-style: none; display: grid; gap: 10px; font-size: 24px; color: #55636a; }
li::before { content: '✓'; color: #55636a; margin-inline-end: 12px; }
.card { background: #fff; border: 2px solid #e4ded3; border-radius: 24px; padding: 22px; display: grid; gap: 12px; }
.row { display: flex; align-items: center; gap: 12px; font-size: 20px; }
.box { width: 22px; height: 22px; border: 2.5px solid #1f2a2e; border-radius: 6px; flex-shrink: 0; }
.box.on { background: #0f5e5a; border-color: #0f5e5a; }
.bar { height: 10px; border-radius: 99px; background: #e4ded3; }
.bar span { display: block; height: 100%; width: 62%; background: #0f5e5a; border-radius: 99px; }
</style></head><body>
<div>
  <div class="brand">${star(40, '#0f5e5a')} ${d.meta.siteName}</div>
  <h1>${d.hero.title}</h1>
  <ul>${points}</ul>
</div>
<div class="card" aria-hidden="true">
  <div class="row" style="font-weight:700">${d.calendar.day.replace('{n}', '12')}</div>
  <div class="bar"><span></span></div>
  <div class="row"><span class="box on"></span>${d.prayers[0]}</div>
  <div class="row"><span class="box on"></span>${d.calendar.pages.replace('{from}', '232').replace('{to}', '252')}</div>
  <div class="row"><span class="box"></span>${d.wizard.preview.childrenTitle}</div>
</div>
</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `public/og/og-${lang}.png` });
  console.log(`public/og/og-${lang}.png`);
}
await browser.close();
