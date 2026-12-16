/**
 * Renders the app icons (PWA manifest + Apple touch icon) from the ۞ mark.
 * Run with: node scripts/make-icons.mjs
 */
import { chromium } from '@playwright/test';

const TEAL = '#0f5e5a';
const PAPER = '#faf7f2';

/** `pad` is the share of the side kept empty around the mark (maskable icons need ~20%). */
function svg(size, { pad, rounded }) {
  const inner = size * (1 - 2 * pad);
  const scale = inner / 24;
  const offset = size * pad;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rounded ? size * 0.22 : 0}" fill="${TEAL}"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})" fill="none" stroke="${PAPER}" stroke-width="1.6" stroke-linejoin="round">
    <path d="M5.5 5.5h13v13h-13z"/><path d="M12 2.8L21.2 12 12 21.2 2.8 12z"/>
  </g></svg>`;
}

const icons = [
  { file: 'public/icons/icon-192.png', size: 192, pad: 0.16, rounded: true },
  { file: 'public/icons/icon-512.png', size: 512, pad: 0.16, rounded: true },
  { file: 'public/icons/maskable-512.png', size: 512, pad: 0.26, rounded: false },
  { file: 'public/icons/apple-touch-icon.png', size: 180, pad: 0.2, rounded: false },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const icon of icons) {
  await page.setViewportSize({ width: icon.size, height: icon.size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg(icon.size, icon)}</body></html>`,
  );
  await page.locator('svg').screenshot({ path: icon.file, omitBackground: true });
  console.log('wrote', icon.file);
}
await browser.close();
