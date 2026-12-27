import { test as base, expect } from '@playwright/test';
import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from '../../scripts/build.mjs';
import { serve } from '../../scripts/serve.mjs';
import { arrive, arrow, expectHeard, heard, openWord, root, tapLetters } from './app.mjs';

const READY = 'Ready without internet';

// Every test here gets its own server, so that it can be switched off or updated.
const test = base.extend({
  host: async ({}, use) => {
    const temp = await mkdtemp(path.join(tmpdir(), 'kids-app-offline-'));
    const dir = path.join(temp, 'v1');
    await build({ root, out: dir, draft: true });
    const { server, url } = await serve({ dir });
    let off = false;
    await use({
      url, dir,
      turnOff: () => { off = true; server.closeAllConnections(); return new Promise(r => server.close(r)); },
      // Publishes a new version whose first set has another name.
      async update() {
        const project = path.join(temp, 'project');
        for (const folder of ['src', 'data', 'assets']) await cp(path.join(root, folder), path.join(project, folder), { recursive: true });
        const sets = path.join(project, 'data/sets.json');
        await writeFile(sets, (await readFile(sets, 'utf8')).replace("Teacher's words", 'New words'));
        await build({ root: project, out: path.join(temp, 'v2'), draft: true });
        server.dir = path.join(temp, 'v2');
      },
    });
    if (!off) { server.closeAllConnections(); server.close(); }
  },
});

test('works with the internet off once it says so', async ({ page, host }) => {
  await page.goto(host.url);
  await expect(page.getByText(READY)).toBeVisible();
  await host.turnOff();
  await openWord(page, host.url, 'bug');
  await expect(page.locator('.picture img')).toHaveJSProperty('complete', true);
  expect(await page.locator('.picture img').evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
  await tapLetters(page);
  const { x, y } = await arrow(page);
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x[2], y);
  await arrive(page, 2);
  await page.mouse.up();
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 stops/bu.mp3');
  await heard(page);
  expect(await page.evaluate(() => document.fonts.check('700 20px Andika'))).toBe(true);
});

test('never says ready when a file did not arrive', async ({ page, host }) => {
  await writeFile(path.join(host.dir, 'sw.js'), (await readFile(path.join(host.dir, 'sw.js'), 'utf8')).replace('words/tug.mp3', 'words/gone.mp3'));
  await page.goto(host.url);
  await expect(page.getByText('Not saved yet. Connect to the internet and open again.')).toBeVisible();
  await expect(page.getByText(READY)).toHaveCount(0);
});

test('tries again to save when the internet is back, without being closed', async ({ page, host }) => {
  const worker = path.join(host.dir, 'sw.js');
  const good = await readFile(worker, 'utf8');
  await writeFile(worker, good.replace('words/tug.mp3', 'words/gone.mp3'));
  await page.goto(host.url);
  await expect(page.getByText('Not saved yet')).toBeVisible();
  await writeFile(worker, good);
  await page.evaluate(() => dispatchEvent(new Event('online')));
  await expect(page.getByText(READY)).toBeVisible();
});

test('says what to do if the internet drops during the very first opening', async ({ page, host }) => {
  await page.route('**/words.json', route => route.abort());
  await page.goto(host.url);
  await expect(page.getByText('Connect to the internet and open again')).toBeVisible({ timeout: 8000 });
});

test('an update waits until the app is opened again', async ({ page, host }) => {
  await page.goto(host.url);
  await expect(page.getByText(READY)).toBeVisible();
  await host.update();
  await openWord(page, host.url, 'bug'); // opens version 1, which finds version 2 in the background
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting)).toBe(true);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(500);
  await expect(page.locator('.word')).toHaveAttribute('data-word', 'bug'); // still playing, undisturbed
  await page.goto(host.url);
  await expect(page.getByRole('button', { name: 'New words' })).toBeVisible();
});

test('coming back to the tiles from another app also brings in an update', async ({ page, host }) => {
  await page.goto(host.url);
  await expect(page.getByText(READY)).toBeVisible();
  await host.update();
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting)).toBe(true);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByRole('button', { name: 'New words' })).toBeVisible();
});

test('an update never pulls a child out of a word just opened', async ({ page, host }) => {
  await page.goto(host.url);
  await expect(page.getByText(READY)).toBeVisible();
  await host.update();
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting)).toBe(true);
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); setTimeout(() => document.querySelector('.tile').click(), 50); });
  await page.waitForTimeout(3500);
  await expect(page.locator('.word')).toBeVisible();
});

test('opens even where the browser refuses to save anything', async ({ page, host }) => {
  await page.addInitScript(() => { ServiceWorkerContainer.prototype.getRegistration = ServiceWorkerContainer.prototype.register = () => Promise.reject(new Error('refused')); });
  await page.goto(host.url);
  await expect(page.getByText('Not saved yet')).toBeVisible();
  await expect(page.getByRole('button', { name: "Teacher's words" })).toBeVisible();
});

test('asks nothing of any other address', async ({ page, host }) => {
  const outside = [];
  page.context().on('request', r => { if (!r.url().startsWith(host.url)) outside.push(r.url()); });
  await openWord(page, host.url, 'bug');
  await page.getByRole('button', { name: 'All words' }).click();
  await expect(page.getByText(READY)).toBeVisible();
  expect(outside).toEqual([]);
});

test('has what the Home Screen needs', async ({ page, host }) => {
  await page.goto(host.url);
  const manifest = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
  expect(manifest).toMatchObject({ name: 'Sound It Out', display: 'standalone', start_url: './' });
  const icon = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=apple-touch-icon]').href)).headers.get('content-type'));
  expect(icon).toBe('image/png');
});
