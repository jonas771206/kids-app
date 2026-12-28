// Takes the pictures and the recording for the report. The checks themselves are in playwright.config.mjs.
import { defineConfig } from '@playwright/test';
import base from './playwright.config.mjs';

export default defineConfig({
  ...base,
  testDir: 'test/screens',
  outputDir: 'test-results/screens',
  projects: base.projects.filter(p => p.use.browserName === 'chromium'),
});
