import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * `astro preview` does not apply Cloudflare's `public/_headers`, so this test injects the
 * production Content-Security-Policy itself and checks that the app (including the PDF
 * engine, its WebAssembly layout and font loading) still works under it.
 */
const csp = readFileSync('public/_headers', 'utf8')
  .split('\n')
  .find((line) => line.trim().startsWith('Content-Security-Policy:'))!
  .split(':')
  .slice(1)
  .join(':')
  .trim();

test('the app and the PDF work under the production CSP', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (msg) => {
    if (/Content Security Policy|Refused to/i.test(msg.text())) violations.push(msg.text());
  });
  await page.route('**/*', async (route) => {
    const response = await route.fetch();
    const headers = { ...response.headers() };
    if ((headers['content-type'] ?? '').includes('text/html'))
      headers['content-security-policy'] = csp;
    await route.fulfill({ response, headers });
  });

  const plan = Buffer.from(
    JSON.stringify({
      v: 1,
      m: 'a',
      c: [],
      s: '2027-02-08',
      g: ['quran-plan', 'charity-give'],
      k: 1,
      b: 0,
    }),
  )
    .toString('base64')
    .replace(/=+$/, '');
  await page.goto(`/ar/#p=${plan}`);
  await expect(page.getByRole('heading', { name: 'المعاينة' })).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'تنزيل ملف PDF' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('ramadan-planner-ar.pdf');
  expect(violations).toEqual([]);
});
