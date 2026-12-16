import { defineConfig, devices } from '@playwright/test';

// E2E_PORT lets the suite run next to a dev server already using 4321.
const port = Number(process.env.E2E_PORT ?? 4321);

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${port}`, trace: 'on-first-retry' },
  projects: [{ name: 'mobile-chrome', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: `npm run preview -- --port ${port}`,
    url: `http://localhost:${port}/fr/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
