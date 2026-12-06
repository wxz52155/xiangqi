import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    channel: process.env.PW_CHANNEL || 'chrome',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173',
      cwd: 'apps/web',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    // Android App 的隐藏网页组件（pnpm build:bridge 输出），用来测 App ↔ 网页互通
    {
      command: 'node node_modules/vite/bin/vite.js preview -c vite.bridge.config.ts --host 127.0.0.1 --port 4174',
      cwd: 'apps/web',
      url: 'http://127.0.0.1:4174/bridge.html',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
