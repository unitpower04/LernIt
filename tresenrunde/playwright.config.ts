import { defineConfig } from '@playwright/test';

const port = 5199;
export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${port}`, trace: 'off', viewport: { width: 1280, height: 860 } },
  webServer: {
    command: `npx tsx server/index.ts`,
    env: { PORT: String(port) },
    url: `http://localhost:${port}/healthz`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
