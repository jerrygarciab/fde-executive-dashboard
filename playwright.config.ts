import { defineConfig } from '@playwright/test';

// Tests open the real built HTML from disk (file:) at the required viewport.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1,
  reporter: 'list',
  use: {
    viewport: { width: 1920, height: 1080 },
    acceptDownloads: true,
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
