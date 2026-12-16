import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { SITE_URL } from './src/config';

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    react(),
    sitemap({
      i18n: { defaultLocale: 'fr', locales: { fr: 'fr', ar: 'ar', en: 'en' } },
      // The root page only redirects to a language.
      filter: (page) => new URL(page).pathname !== '/',
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    // The PDF engine (~450 KB gzipped) is a lazy chunk loaded only on "Download the PDF".
    build: { chunkSizeWarningLimit: 1400 },
  },
});
