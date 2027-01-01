import { test as base, expect } from '@playwright/test';
import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from '../../scripts/build.mjs';
import { serve } from '../../scripts/serve.mjs';
import { arrive, arrow, countThing, expectHeard, heard, inOrder, openMath, openWord, root, tapLetters, press } from './app.mjs';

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
      // Publishes a new version whose start button has another name.
      async update() {
        const project = path.join(temp, 'project');
        for (const folder of ['src', 'data', 'assets']) await cp(path.join(root, folder), path.join(project, folder), { recursive: true });
        const home = path.join(project, 'src/home.js');
        await writeFile(home, (await readFile(home, 'utf8')).replace("'Start'", "'New start'"));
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

test('counting works with the internet off', async ({ page, host }) => {
  await page.goto(host.url);
  await expect(page.getByText(READY)).toBeVisible();
  await host.turnOff();
  await page.goto(host.url);
  await openMath(page, 'Count');
  await page.waitForTimeout(500);
  expect(await page.locator('.thing img').first().evaluate(i => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
  await expect.poll(() => heard(page)).toContain('voice/count.mp3');
  for (let i = 0; i < await page.locator('.thing').count(); i++) {
    await countThing(page, i);
    await expect.poll(() => heard(page)).toMatch(/^numbers\//);
  }
  await expect(page.locator('.number')).not.toHaveText('');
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
  await expect(page.getByRole('button', { name: 'New start' })).toBeVisible();
});

// Safari otherwise keeps using a file it already has in memory, and mixes the old version with the new one.
test('saved files are always asked for again, never reused from memory', async ({ page, host }) => {
  await page.goto(host.url);
  await expect(page.getByText(READY)).toBeVisible();
  await page.goto(host.url);
  const rule = file => page.evaluate(async file => (await fetch(file, { cache: 'no-store' })).headers.get('cache-control'), file);
  for (const file of ['./index.html', './home.js', './words.json', './app.css']) expect(await rule(file)).toBe('no-cache');
});

test('coming back to the first page from another app also brings in an update', async ({ page, host }) => {
  await page.goto(host.url);
  await expect(page.getByText(READY)).toBeVisible();
  await host.update();
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting)).toBe(true);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByRole('button', { name: 'New start' })).toBeVisible();
});

test('an update never pulls a child out of a word just opened', async ({ page, host }) => {
  await page.goto(host.url);
  await expect(page.getByText(READY)).toBeVisible();
  await host.update();
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting)).toBe(true);
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); setTimeout(() => document.querySelector('.start').click(), 50); });
  await page.waitForTimeout(3500);
  await expect(page.locator('.word')).toBeVisible();
});

test('opens even where the browser refuses to save anything', async ({ page, host }) => {
  await page.addInitScript(() => { ServiceWorkerContainer.prototype.getRegistration = ServiceWorkerContainer.prototype.register = () => Promise.reject(new Error('refused')); });
  await page.goto(host.url);
  await expect(page.getByText('Not saved yet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});

test('asks nothing of any other address', async ({ page, host }) => {
  const outside = [];
  page.context().on('request', r => { if (!r.url().startsWith(host.url)) outside.push(r.url()); });
  await openWord(page, host.url, 'bug');
  await press(page, 'Home');
  await expect(page.getByText(READY)).toBeVisible();
  await press(page, 'Build words');
  await expect.poll(() => heard(page)).toMatch(/voice\/build/);
  await press(page, 'Home');
  for (const name of ['Count', 'More or less?', 'Put together', 'Take away', 'What comes next?', 'Longer or shorter?']) {
    await heard(page);
    await press(page, 'Math');
    await press(page, name);
    await expect.poll(() => heard(page), `${name} has begun`).toMatch(/^(voice|numbers)\//);
    await press(page, 'Home');
  }
  expect(outside).toEqual([]);
});

test('has what the Home Screen needs', async ({ page, host }) => {
  await page.goto(host.url);
  const manifest = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
  expect(manifest).toMatchObject({ name: 'Sound It Out', display: 'standalone', start_url: './' });
  const icon = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=apple-touch-icon]').href)).headers.get('content-type'));
  expect(icon).toBe('image/png');
});

// The screen's shape makes no difference to these, so once is enough.
// What should be heard is worked out here from the list, not with the app's own rules, so that a wrong rule shows.
const words = (await readFile(path.join(root, 'data/words.csv'), 'utf8')).trim().split('\n').slice(1).map(row => {
  const [word, dots] = row.split(',');
  const letters = dots.split('-').map(dot => `letters/${dot.split('=').at(-1)}.mp3`);
  const joined = letters.slice(1).map((_, i) => (i + 2 === word.length ? `words/${word}.mp3` : `stops/${word.slice(0, i + 2)}.mp3`));
  return { word, letters, joined };
});

test.describe('without internet', () => {
  test.describe.configure({ mode: 'parallel' });
  test.beforeEach(({ viewport }) => test.skip(viewport.width < viewport.height, 'checked in landscape'));

  test('every word has all its own sounds', async ({ page, host }) => {
    await page.goto(host.url);
    await expect(page.getByText(READY)).toBeVisible();
    await host.turnOff();
    await page.goto(host.url);
    const found = await page.evaluate(async () => {
      const { soundsFor } = await import('./words.js');
      const { words } = await (await fetch('./words.json')).json();
      const size = {};
      for (const sound of new Set(words.flatMap(soundsFor))) size[sound] = (await (await fetch(`./sounds/${sound}`)).arrayBuffer()).byteLength;
      return words.map(w => ({ word: w.word, sounds: soundsFor(w), silent: soundsFor(w).filter(s => !(size[s] > 1000)) }));
    });
    expect(found).toEqual(words.map(w => ({ word: w.word, sounds: [...w.letters, ...w.joined], silent: [] })));
  });

  // Every shape of word, by hand.
  for (const mine of [['cat', 'yes', 'job', 'hum', 'web', 'lot'], ['milk', 'jump', 'tent', 'flag', 'stop', 'crab']]) {
    test(`${mine.join(', ')} say their own sounds`, async ({ page, host }) => {
      test.setTimeout(90_000);
      await inOrder(page);
      await page.addInitScript(mine => { // only these words, still read from what the app saved
        const real = window.fetch;
        window.fetch = async (...asked) => {
          const answer = await real(...asked);
          if (!String(asked[0]).endsWith('words.json')) return answer;
          const list = await answer.json();
          return Response.json({ ...list, words: mine.map(word => list.words.find(w => w.word === word)) });
        };
      }, mine);
      if (mine.some(word => word.length > 3)) await page.addInitScript(() => localStorage.setItem('settings', '{"fourLetters":true}'));
      await page.goto(host.url);
      await expect(page.getByText(READY)).toBeVisible();
      await host.turnOff();
      await page.goto(host.url);
      await page.getByRole('button', { name: 'Start' }).click();
      for (const { word, letters, joined } of mine.map(word => words.find(w => w.word === word))) {
        await expect(page.locator('.word')).toHaveAttribute('data-word', word);
        for (const [i, sound] of letters.entries()) {
          await heard(page);
          await page.locator('.letter').nth(i).click();
          await expect.poll(() => page.evaluate(() => document.body.dataset.played ?? '')).toContain(sound);
        }
        // The first word also says "Now slide", which must be over before the slide is listened to.
        if (word === mine[0]) await expect.poll(() => page.evaluate(() => document.body.dataset.played ?? '')).toContain('voice/slide.mp3');
        for (const [i, sound] of joined.entries()) {
          const { x, y } = await arrow(page);
          await page.mouse.move(x[0], y);
          await heard(page);
          await page.mouse.down();
          await page.mouse.move(x[i + 2], y);
          await arrive(page, i + 2);
          await page.mouse.up();
          await expectHeard(page, [...letters.slice(0, i + 2), sound].join(' '));
        }
        await press(page, 'Next word');
      }
      await expect(page.locator('.prize')).toHaveCount(mine.length);
    });
  }
});
