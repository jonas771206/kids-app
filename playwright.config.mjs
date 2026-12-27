import { defineConfig } from '@playwright/test';

// CHROMIUM_PATH points at an installed browser where Playwright cannot download its own.
const executablePath = process.env.CHROMIUM_PATH;
const sizes = { landscape: { width: 1180, height: 820 }, portrait: { width: 820, height: 1180 } };
const browsers = executablePath ? ['chromium'] : ['chromium', 'webkit'];

export default defineConfig({
  testDir: 'test/browser',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  workers: 3,
  use: { hasTouch: true, launchOptions: executablePath ? { executablePath } : {} },
  projects: browsers.flatMap(browserName => Object.entries(sizes).map(([name, viewport]) => ({ name: `${browserName} ${name}`, use: { browserName, viewport } }))),
});
