import { defineConfig, devices } from '@playwright/test';

// Drives a real browser against the built docs site. E2E_PORT moves the preview server off the default port.
const port = Number(process.env.E2E_PORT ?? 5212);

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  webServer: {
    command: `npm run docs:build && npx vitepress preview docs --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
  use: {
    baseURL: `http://localhost:${port}`,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
