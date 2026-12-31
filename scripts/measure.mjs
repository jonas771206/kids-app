// Measures how fast the app is and how much an iPad has to download.
//   npm run measure
// Ends with 1 when a target in targets.mjs is missed. The middle value counts, because one slow moment of the computer says nothing about the app.
import { chromium } from '@playwright/test';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';
import { serve } from './serve.mjs';
import { missed } from './targets.mjs';

const TRIES = 5;
const HOME_WIFI = { offline: false, latency: 50, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 }; // 10 Mbit/s

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const installed = '/opt/pw-browsers/chromium'; // see check.mjs
const executablePath = process.env.CHROMIUM_PATH ?? (existsSync(installed) ? installed : undefined);
const middle = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const spread = list => !list.length ? 'nothing to measure' : `middle ${Math.round(middle(list))} ms, slowest ${Math.round(Math.max(...list))} ms (${list.length} measured)`;

const dir = await mkdtemp(path.join(tmpdir(), 'kids-app-measure-'));
const { files } = await build({ root, out: dir, draft: true });
const { server, url } = await serve({ dir });
const browser = await chromium.launch({ executablePath });
const newPage = async () => (await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true })).newPage();

// Download: everything the app saves on the iPad.
const sizes = {};
for (const file of files) {
  const kind = file.includes('/') ? file.split('/')[0] : 'code and word list';
  sizes[kind] = (sizes[kind] ?? 0) + (await readFile(path.join(dir, file))).length;
}
const total = Object.values(sizes).reduce((a, b) => a + b);

// First load: from opening the address, with nothing saved, until the start button can be pressed.
const loads = [];
for (let i = 0; i < TRIES; i++) {
  const page = await newPage();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', HOME_WIFI);
  await page.addInitScript(() => {
    new MutationObserver((_, me) => {
      if (document.querySelector('.start')) { me.disconnect(); requestAnimationFrame(() => { window.usable = performance.now(); }); }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(url);
  loads.push(await (await page.waitForFunction(() => window.usable)).jsonValue());
  await page.context().close();
}

// Tap to sound: from the finger landing until the app starts the sound, and how long that recording stays quiet at its start.
const page = await newPage();
await page.addInitScript(() => {
  window.taps = [];
  let down = 0;
  addEventListener('pointerdown', e => { down = e.timeStamp; }, { capture: true });
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    const samples = this.buffer.getChannelData(0);
    let peak = 0;
    for (const s of samples) peak = Math.max(peak, Math.abs(s));
    const quiet = samples.findIndex(s => Math.abs(s) > peak / 20) / this.buffer.sampleRate * 1000;
    if (down) window.taps.push({ app: performance.now() - down, quiet });
    down = 0;
    return start.apply(this, args);
  };
});
await page.goto(url);
await page.getByRole('button', { name: 'Start' }).tap();
const letters = [];
let silent = 0; // taps whose sound had not started before the next tap
for (let word = 0; word < 6; word++) {
  await page.waitForTimeout(1500); // a child looks first, and the word's sounds arrive
  await page.evaluate(() => { window.taps.length = 0; });
  const buttons = await page.locator('.letter').all();
  for (const letter of buttons) {
    await letter.tap();
    await page.waitForTimeout(700);
  }
  const heard = await page.evaluate(() => window.taps);
  letters.push(...heard);
  silent += buttons.length - heard.length;
  await page.getByRole('button', { name: 'Next word' }).press('Enter');
}
await browser.close();
server.close();
await rm(dir, { recursive: true, force: true });

const mb = bytes => `${(bytes / 1e6).toFixed(1)} MB`;
const taps = letters.map(t => t.app + t.quiet);
console.log(`First load, on 10 Mbit/s: ${spread(loads)}
Download, everything:     ${mb(total)} in ${files.length} files (${Object.entries(sizes).sort((a, b) => b[1] - a[1]).map(([kind, size]) => `${kind} ${mb(size)}`).join(', ')})
Tap to sound:             ${spread(taps)}${silent ? `, and ${silent} taps without a sound` : ''}
  of which the app:       ${spread(letters.map(t => t.app))}
  and the quiet start of the recording: ${spread(letters.map(t => t.quiet))}
Not measured: a real iPad, Safari's engine, and the time the iPad's own sound system adds.`);

const slow = missed({ load: middle(loads), download: total, tap: silent ? undefined : middle(taps) });
console.log(slow.length ? `\nTargets missed:\n${slow.join('\n')}` : '\nAll targets are met.');
process.exitCode = slow.length ? 1 : 0;
