// Shared set-up: builds a draft of the real app once per worker and serves it.
import { test as playwright, expect } from '@playwright/test';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../../scripts/build.mjs';
import { serve } from '../../scripts/serve.mjs';

export { expect };
export const root = fileURLToPath(new URL('../..', import.meta.url));

// Every browser test starts from this one, because it is silent: sounds run as usual, but nothing comes out of the speakers.
export const silent = playwright.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(() => {
      const { connect } = AudioNode.prototype;
      AudioNode.prototype.connect = function (to, ...rest) {
        if (!(to instanceof AudioDestinationNode)) return connect.call(this, to, ...rest);
        const mute = to.context.createGain();
        mute.gain.value = 0;
        connect.call(mute, to);
        window.muted = (window.muted ?? 0) + 1;
        return connect.call(this, mute);
      };
    });
    await use(context);
  },
});

export const test = silent.extend({
  site: [async ({}, use) => {
    const dir = await mkdtemp(path.join(tmpdir(), 'kids-app-site-'));
    await build({ root, out: dir, draft: true });
    const { server, url } = await serve({ dir });
    await use(url);
    server.close();
  }, { scope: 'worker' }],
  // Fails any test in which the page reports an error.
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await use(page);
    expect(errors).toEqual([]);
  },
});

// The sounds started since the last call.
export const heard = page => page.evaluate(() => { const s = document.body.dataset.played ?? ''; document.body.dataset.played = ''; return s.trim(); });
export const expectHeard = (page, sounds) => expect.poll(() => page.evaluate(() => (document.body.dataset.played ?? '').trim())).toBe(sounds);

// Serves the word list with one word's picture left out, as for a word that has none yet.
export const withoutPicture = (page, word) => page.route('**/words.json', async route => {
  const list = await (await route.fetch()).json();
  await route.fulfill({ json: { ...list, words: list.words.map(w => w.word === word ? { ...w, picture: null } : w) } });
});

// Waits until every picture on the page has arrived, also those in the background, and fails if one is missing.
export const expectPictures = page => expect.poll(() => page.evaluate(async () => {
  const shown = [...document.images].map(i => i.src);
  for (const node of document.querySelectorAll('#app *')) shown.push(...[...getComputedStyle(node).backgroundImage.matchAll(/url\("(.+?)"\)/g)].map(m => m[1]));
  const lost = await Promise.all(shown.map(src => { const i = new Image(); i.src = src; return i.decode().then(() => null, () => src); }));
  return shown.length ? lost.filter(Boolean) : 'no pictures';
})).toEqual([]);

// Presses a button from the keyboard, which does not have to wait until a new page has settled.
export const press = (page, name) => page.getByRole('button', { name }).press('Enter');

// Takes the chance out of picking: words come in the order of the list, so the first six are the teacher's words.
export const inOrder = page => page.addInitScript(() => { Math.random = () => 0.999999; });

export async function openWord(page, site, word) {
  await inOrder(page);
  await page.goto(site);
  await page.getByRole('button', { name: 'Start' }).click();
  while (await page.locator('.word').getAttribute('data-word') !== word) await press(page, 'Next word');
  await heard(page);
}

// Taps every letter, which is what unlocks the arrow.
export async function tapLetters(page) {
  for (const letter of await page.locator('.letter').all()) {
    await letter.click();
    await expect.poll(() => heard(page)).toMatch(/^letters\//);
  }
}

// Acts out an iPad fault: after a lock the audio says it is running, but nothing plays or ends.
// Set window.testAudio.frozen to true to start it.
export async function canFreeze(page) {
  await page.addInitScript(() => {
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor() { super(); window.testAudio = this; }
      createBufferSource() { const s = super.createBufferSource(); if (this.frozen) s.start = () => {}; return s; }
    };
  });
}

// Opens a math activity from the first page. The first touch also wakes the sound.
export async function openMath(page, name) {
  await page.getByRole('button', { name: 'Math' }).click();
  await press(page, name);
}

// Counts one thing. A tap does nothing while a number is still being said, so this taps until it counts.
export const countThing = (page, i) => expect(async () => {
  const thing = page.locator('.thing').nth(i);
  await thing.click();
  await expect(thing).toHaveClass(/counted/, { timeout: 50 });
}).toPass({ intervals: [100] });

// Where to put the finger: 0 is the start of the arrow, n is just past letter n.
export const arrow = page => page.evaluate(() => {
  const r = document.querySelector('.arrow').getBoundingClientRect();
  const x = [r.left + 3, ...[...document.querySelectorAll('.letter')].map(l => { const b = l.getBoundingClientRect(); return b.left + b.width * 0.6; })];
  return { x, y: r.top + r.height / 2 };
});

// The arrow has a top speed, so the circle gets there after the finger. Waits until it has reached n letters.
export const arrive = (page, n) => expect(page.locator('.letter.reached')).toHaveCount(n);
