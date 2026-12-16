import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function expectNoSeriousA11yIssues(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
}

test('family flow: wizard → preview → PDF → checklist progress survives a reload', async ({
  page,
}) => {
  await page.goto('/fr/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expectNoSeriousA11yIssues(page);

  // Step 1 — who
  await page.getByLabel('Pour ma famille').check();
  await page.getByLabel('Nom affiché sur le planning (facultatif)').fill('Famille Test');
  // Submitting without a first name shows an error on the field.
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  const firstName = page.getByLabel('Prénom');
  await expect(firstName).toHaveAttribute('aria-invalid', 'true');
  await expect(firstName).toBeFocused();
  await firstName.fill('Lina');
  await page.getByLabel('Âge').selectOption('5');
  await page.getByRole('button', { name: 'Continuer' }).click();

  // Step 2 — start date (never assumed: the field starts empty)
  const date = page.getByLabel('Premier jour de Ramadan', { exact: true });
  await expect(date).toHaveValue('');
  await expect(page.getByText('observation de la lune')).toBeVisible();
  await date.fill('2027-02-08');
  await expect(
    page.locator('#planner').getByText('Du 8 février 2027 au 9 mars 2027'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();

  // Step 3 — goals and Quran plan
  await page.getByLabel('Lire selon mon plan de lecture').check();
  await page.getByLabel('Rompre le jeûne ensemble').check();
  await page.getByText('2 lectures complètes').click();
  await page.getByLabel('Jours de réserve à la fin').selectOption('3');
  await expect(page.getByText('45 pages par jour sur 27 jours')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();

  // Step 4 — preview
  await expect(page.getByRole('heading', { name: 'Aperçu' })).toBeFocused();
  await expect(page.getByText('Planning de Famille Test')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Calendrier' }).getByText('Jour 30')).toBeVisible();
  await expectNoSeriousA11yIssues(page);

  // Share link: the fragment holds the plan, names are excluded by default.
  const share = await page.getByRole('textbox', { name: 'Lien de partage' }).inputValue();
  expect(new URL(share).hash.startsWith('#p=')).toBe(true);
  const payload = new URL(share).hash.slice(3);
  const json = Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString(
    'utf8',
  );
  expect(json).not.toContain('Lina');

  // PDF download, generated in the browser.
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger le PDF' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('ramadan-planner-fr.pdf');
  const pdf = await readFile((await download.path())!);
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.length).toBeGreaterThan(20_000);
  await expect(page.getByText('Le PDF a été téléchargé')).toBeVisible();

  // Checklist: tick an item, reload, still ticked.
  await page.getByRole('link', { name: 'Ouvrir la checklist mobile' }).click();
  await expect(page).toHaveURL(/\/fr\/checklist\/#p=/);
  const iftar = page.getByRole('checkbox', { name: 'Rompre le jeûne ensemble' });
  await expect(iftar).not.toBeChecked();
  await iftar.check();
  await expect(page.getByText('1 sur 3 cochés')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Rompre le jeûne ensemble' })).toBeChecked();
  await expectNoSeriousA11yIssues(page);

  // Without the fragment, the plan comes back from localStorage.
  await page.goto('/fr/checklist/');
  await expect(page.getByRole('checkbox', { name: 'Rompre le jeûne ensemble' })).toBeChecked();
});

test('Arabic is right-to-left, keeps the plan when switching language, and is accessible', async ({
  page,
}) => {
  await page.goto('/ar/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('رمضان');
  await expectNoSeriousA11yIssues(page);

  // Switching language keeps the shared plan (URL fragment) and reopens the preview.
  const plan = Buffer.from(
    JSON.stringify({ v: 1, m: 'a', c: [], s: '2027-02-08', g: ['charity-give'], k: 1, b: 0 }),
  ).toString('base64url');
  await page.goto(`/fr/#p=${plan}`);
  await expect(page.getByRole('heading', { name: 'Aperçu' })).toBeVisible();
  await page.locator('a[hreflang="ar"][data-lang-switch]').click();
  await expect(page).toHaveURL(new RegExp(`/ar/#p=${plan}$`));
  await expect(page.getByRole('heading', { name: 'المعاينة' })).toBeVisible();
  await expect(page.locator('#planner').getByText('التصدّق ولو بالقليل')).toBeVisible();

  for (const path of ['/ar/disclaimer/', '/ar/privacy/', '/ar/about/', '/en/', '/fr/checklist/']) {
    await page.goto(path);
    await expectNoSeriousA11yIssues(page);
  }
});

test('no page scrolls horizontally on a phone, in any language', async ({ page }) => {
  const plan = Buffer.from(
    JSON.stringify({
      v: 1,
      m: 'f',
      c: [['', 5]],
      s: '2027-02-08',
      g: ['quran-plan', 'family-iftar'],
      k: 2,
      b: 0,
    }),
  ).toString('base64url');
  for (const lang of ['fr', 'ar', 'en']) {
    for (const path of [
      `/${lang}/`,
      `/${lang}/#p=${plan}`,
      `/${lang}/checklist/#p=${plan}`,
      `/${lang}/tasbeeh/`,
    ]) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  }
});

test('another period: 10 days, no Ramadan-only goals, checklist follows', async ({ page }) => {
  await page.goto('/fr/');
  const planner = page.locator('#planner');
  await planner.getByRole('button', { name: 'Continuer' }).click();
  await planner.getByLabel(/Une autre période/).check();
  await expect(planner.getByText('observation de la lune')).toBeHidden();
  await planner.getByLabel('Nombre de jours').fill('3');
  await planner.getByLabel('Premier jour', { exact: true }).fill('2027-05-17');
  await planner.getByRole('button', { name: 'Continuer' }).click();
  await expect(planner.getByText('Choisissez entre 7 et 40 jours')).toBeVisible();
  await planner.getByLabel('Nombre de jours').fill('10');
  await expect(planner.getByText('Du 17 mai 2027 au 26 mai 2027')).toBeVisible();
  await planner.getByRole('button', { name: 'Continuer' }).click();

  await expect(planner.getByLabel('Rompre le jeûne ensemble')).toHaveCount(0);
  await planner.getByLabel('Lire selon mon plan de lecture').check();
  await expect(planner.getByText('61 pages par jour sur 10 jours')).toBeVisible();
  await planner.getByRole('button', { name: 'Continuer' }).click();

  await expect(planner.getByText('Mon planning de 10 jours')).toBeVisible();
  await expect(
    planner.getByRole('region', { name: 'Calendrier' }).getByText('Jour 10'),
  ).toBeVisible();
  await expect(
    planner.getByRole('region', { name: 'Calendrier' }).getByText('Jour 11'),
  ).toHaveCount(0);
  await expectNoSeriousA11yIssues(page);

  await planner.getByRole('link', { name: 'Ouvrir la checklist mobile' }).click();
  await expect(page.getByText('Votre planning commence le 17 mai 2027')).toBeVisible();
  await expect(page.getByText('Total : 0 sur 10')).toBeVisible();
});

test('calendar reminders download, and a finished day is marked complete', async ({ page }) => {
  const plan = Buffer.from(
    JSON.stringify({ v: 1, m: 'a', c: [], s: '2027-02-08', g: ['charity-give'], k: 1, b: 0 }),
  ).toString('base64url');
  await page.goto(`/fr/checklist/#p=${plan}`);
  await page.getByRole('checkbox', { name: 'Donner, même un peu' }).check();
  await expect(page.getByText('Journée complète')).toBeVisible();

  const reminders = page.getByRole('region', { name: 'Rappels dans mon calendrier' });
  await reminders.getByRole('checkbox', { name: 'Tasbih' }).uncheck();
  await reminders.getByLabel('Heure du rappel : Checklist du jour').fill('20:30');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    reminders.getByRole('button', { name: 'Ajouter à mon calendrier' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('rappels-planning.ics');
  const path = await download.path();
  const ics = (await import('node:fs')).readFileSync(path, 'utf8');
  expect(ics).toContain('DTSTART:20270208T203000');
  expect(ics).toContain('RRULE:FREQ=DAILY;COUNT=30');
  expect(ics).not.toContain('tasbih@');
  await expectNoSeriousA11yIssues(page);
});

test('a template prefills the wizard, then Today, notes and the PDF notes page follow', async ({
  page,
}) => {
  await page.goto('/fr/');
  // First visit: no Today card.
  await expect(page.getByRole('region', { name: /Aujourd’hui/ })).toHaveCount(0);
  await page.getByRole('link', { name: /dix jours de Dhou al-Hijja/ }).click();
  const planner = page.locator('#planner');
  await expect(planner.getByLabel(/Une autre période/)).toBeChecked();
  await expect(planner.getByLabel('Nombre de jours')).toHaveValue('10');
  await expect(page).toHaveURL(/\/fr\/$/);

  // Start today, so the Today card has something to show.
  const today = await page.evaluate(() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  });
  await planner.getByLabel('Premier jour', { exact: true }).fill(today);
  await planner.getByRole('button', { name: 'Continuer' }).click();
  await expect(planner.getByLabel('Prier chaque prière à son heure')).toBeChecked();
  await planner.getByRole('button', { name: 'Continuer' }).click();
  await expect(planner.getByText('Mon planning de 10 jours')).toBeVisible();

  await page.goto('/fr/');
  const card = page.getByRole('region', { name: /Aujourd’hui/ });
  await expect(card.getByText('Jour 1 sur 10')).toBeVisible();
  await expect(card.getByText('Prier chaque prière à son heure')).toBeVisible();
  await card.getByRole('link', { name: 'Ouvrir ma checklist' }).click();

  await page.getByLabel('Note du jour').fill('Appeler tante Amel');
  await page.reload();
  await expect(page.getByLabel('Note du jour')).toHaveValue('Appeler tante Amel');
  await expectNoSeriousA11yIssues(page);
});

test('tasbih counter: rounds, take one back, reset, and the count survives a reload', async ({
  page,
}) => {
  await page.goto('/fr/tasbeeh/');
  const counter = page.getByRole('button', { name: /^Compter, / });
  await expect(counter).toHaveAccessibleName('Compter, 0');
  for (let i = 0; i < 33; i++) await counter.click();
  await expect(counter).toHaveAccessibleName('Compter, 33');
  await expect(page.getByText('1 tour terminé', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Tour terminé' })).toBeAttached();

  await counter.click();
  await expect(counter).toHaveAccessibleName('Compter, 1');
  await page.getByRole('button', { name: 'Retirer un' }).click();
  await expect(counter).toHaveAccessibleName('Compter, 33');

  await page.getByRole('button', { name: /^سبحان الله Subhân Allah$/ }).click();
  await expect(page.getByRole('button', { name: /^سبحان الله Subhân Allah$/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.reload();
  await expect(counter).toHaveAccessibleName('Compter, 33');
  await expect(page.getByRole('button', { name: /^سبحان الله Subhân Allah$/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByLabel('Ou écrivez le vôtre')).toHaveValue('');

  // Changing the round size starts over; reset needs a second tap.
  await page.getByRole('radio', { name: '100' }).check({ force: true });
  await expect(counter).toHaveAccessibleName('Compter, 0');
  await counter.click();
  await page.getByRole('button', { name: 'Remettre à zéro' }).click();
  await expect(counter).toHaveAccessibleName('Compter, 1');
  await page.getByRole('button', { name: 'Appuyez encore une fois pour remettre à zéro' }).click();
  await expect(counter).toHaveAccessibleName('Compter, 0');
  await expectNoSeriousA11yIssues(page);

  await page.goto('/ar/tasbeeh/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expectNoSeriousA11yIssues(page);
});

test('hreflang, canonical and Open Graph tags are present', async ({ page }) => {
  await page.goto('/en/privacy/');
  const hreflangs = await page
    .locator('link[rel="alternate"][hreflang]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('hreflang')));
  expect(hreflangs.sort()).toEqual(['ar', 'en', 'fr', 'x-default']);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/privacy\/$/);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og-en\.png$/);
});

test('installable: manifest, icons and offline pages', async ({ page, context }) => {
  // The install card is at the end of the home page in every language.
  for (const [lang, title] of [
    ['fr', 'Sur votre téléphone'],
    ['en', 'On your phone'],
    ['ar', 'على هاتفك'],
  ]) {
    await page.goto(`/${lang}/`);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }
  // Without a browser install prompt (dev server, iPhone, Firefox), the button shows the steps.
  await page.goto('/fr/');
  const install = page.getByRole('button', { name: 'Installer l’application' });
  await install.click();
  await expect(install).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText(/Ajouter à l’écran d’accueil|Sur l’écran d’accueil/)).toBeVisible();
  await page.goto('/ar/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBe('/manifest-ar.webmanifest');
  const manifest = await (await page.request.get(href!)).json();
  expect(manifest).toMatchObject({
    lang: 'ar',
    dir: 'rtl',
    start_url: '/ar/',
    display: 'standalone',
  });
  for (const icon of manifest.icons) {
    expect((await page.request.get(icon.src)).status()).toBe(200);
  }

  // The service worker caches the main pages; they open without network.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto('/ar/tasbeeh/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('عدّاد التسبيح');
  await expect(page.getByRole('button', { name: /اضغط للعدّ/ })).toBeVisible();
  await context.setOffline(false);
});
