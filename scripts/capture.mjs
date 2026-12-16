/**
 * Captures README screenshots and sample PDFs from a running preview server.
 *   npm run build && npx astro preview --port 4330
 *   node scripts/capture.mjs [baseUrl] [pdfOutDir]
 * Screenshots go to docs/screenshots/. Sample PDFs go to pdfOutDir (default: docs/samples/).
 */
import { chromium, devices } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const base = process.argv[2] ?? 'http://localhost:4330';
const pdfDir = process.argv[3] ?? 'docs/samples';
await mkdir('docs/screenshots', { recursive: true });
await mkdir(pdfDir, { recursive: true });

// A sample family plan (fictional names), shared with names included.
function encode(obj) {
  return Buffer.from(JSON.stringify(obj)).toString('base64url');
}
const plan = encode({
  v: 1,
  m: 'f',
  n: 'Famille Ben Salah',
  c: [
    ['Yasmine', 5],
    ['Adam', 9],
    ['Sara', 12],
  ],
  s: '2027-02-08',
  g: ['prayer-on-time', 'quran-plan', 'charity-give', 'family-iftar', 'character-words'],
  k: 1,
  b: 2,
});
const planAr = encode({
  v: 1,
  m: 'f',
  n: 'عائلة بن صالح',
  c: [
    ['ياسمين', 5],
    ['آدم', 9],
    ['سارة', 12],
  ],
  s: '2027-02-08',
  g: ['prayer-on-time', 'quran-plan', 'charity-give', 'family-iftar', 'character-words'],
  k: 2,
  b: 2,
});

const browser = await chromium.launch();
const mobile = await browser.newContext({ ...devices['Pixel 7'], acceptDownloads: true });
const desktop = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  acceptDownloads: true,
});

async function shot(ctx, url, file, { fullPage = false } = {}) {
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.screenshot({ path: `docs/screenshots/${file}`, fullPage });
  return page;
}

await shot(desktop, `${base}/fr/`, 'home-fr-desktop.png');
await shot(mobile, `${base}/ar/`, 'home-ar-mobile.png');
const preview = await shot(mobile, `${base}/fr/#p=${plan}`, 'preview-fr-mobile.png');

for (const [lang, p] of [
  ['fr', plan],
  ['ar', planAr],
  ['en', plan],
]) {
  const page = await mobile.newPage();
  await page.goto(`${base}/${lang}/#p=${p}`, { waitUntil: 'networkidle' });
  await page.locator('select').first().selectOption(lang);
  const dl = page.waitForEvent('download');
  await page.locator('button.btn-primary').first().click();
  const download = await dl;
  await download.saveAs(`${pdfDir}/sample-${lang}.pdf`);
  console.log(`PDF ${lang}: ${pdfDir}/sample-${lang}.pdf`);
}

const checklist = await mobile.newPage();
await checklist.goto(`${base}/ar/checklist/#p=${planAr}`, { waitUntil: 'networkidle' });
const boxes = checklist.getByRole('checkbox');
await boxes.nth(0).check();
await boxes.nth(2).check();
await checklist.screenshot({ path: 'docs/screenshots/checklist-ar-mobile.png' });
const checklistFr = await mobile.newPage();
await checklistFr.goto(`${base}/fr/checklist/#p=${plan}`, { waitUntil: 'networkidle' });
await checklistFr.getByRole('checkbox').nth(1).check();
await checklistFr.screenshot({ path: 'docs/screenshots/checklist-fr-mobile.png' });

await preview.close();
await browser.close();
console.log('Screenshots in docs/screenshots/');
