import { defineConfig } from '@playwright/test';
import { port } from './site.mjs';

export default defineConfig({
  testDir: '.',
  // Inside node_modules so that no result file can be committed or published.
  outputDir: '../node_modules/.cache/playwright',
  fullyParallel: true,
  reporter: 'list',
  timeout: 20_000,
  use: { baseURL: `http://127.0.0.1:${port}`, locale: 'en-US', actionTimeout: 5_000 },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
  webServer: { command: 'node server.mjs', port, reuseExistingServer: false },
});
