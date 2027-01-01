// Goes through the app as a child would, and saves what it looks like. WORDS chooses the words, SCREENS where to save.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { test, expect, countThing, heard, inOrder, tapLetters, arrow, arrive, press, expectPictures } from '../browser/app.mjs';

const words = (process.env.WORDS ?? 'red,bed').split(',');
const out = process.env.SCREENS ?? 'report/screens';

// Playwright's own recorder needs a download that cloud machines refuse, so this keeps the browser's frames instead.
async function record(page, dir) {
  await mkdir(dir, { recursive: true });
  const browser = await page.context().newCDPSession(page);
  const frames = [];
  browser.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push({ data, at: metadata.timestamp });
    browser.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await browser.send('Page.startScreencast', { format: 'jpeg', quality: 80 });
  return async () => {
    await browser.send('Page.stopScreencast');
    const lines = await Promise.all(frames.map(async ({ data, at }, i) => {
      await writeFile(path.join(dir, `${i}.jpg`), Buffer.from(data, 'base64'));
      return `file ${i}.jpg\nduration ${((frames[i + 1]?.at ?? at + 1) - at).toFixed(3)}`;
    }));
    await writeFile(path.join(dir, 'frames.txt'), lines.join('\n'));
  };
}

test('tour', async ({ page, site }, info) => {
  test.setTimeout(120_000);
  const way = info.project.name.split(' ')[1];
  await page.route('**/words.json', async route => {
    const list = await (await route.fetch()).json();
    const chosen = words.map(w => list.words.find(x => x.word === w)).filter(Boolean);
    await route.fulfill({ json: { ...list, words: chosen } });
  });
  const shot = name => page.screenshot({ path: path.join(out, `${way}-${name}.jpg`), quality: 80, type: 'jpeg' });

  await inOrder(page);
  if (words.some(w => w.length > 3)) await page.addInitScript(() => localStorage.setItem('settings', '{"fourLetters":true}'));
  await page.goto(site);
  const stop = way === 'landscape' ? await record(page, path.join(out, 'frames', 'tour')) : null;
  await expectPictures(page);
  await shot('1-start');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('.word')).toHaveAttribute('data-word', words[0]);
  await page.waitForTimeout(600);
  await shot('2-word');
  await heard(page); // the spoken instruction
  await tapLetters(page);
  await shot('3-letters-tapped');
  const { x, y } = await arrow(page);
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x.at(-1), y);
  await arrive(page, x.length - 1);
  await page.mouse.up();
  await page.waitForTimeout(600);
  await shot('4-word-built');
  for (const word of words.slice(1)) {
    await press(page, 'Next word');
    await expect(page.locator('.word')).toHaveAttribute('data-word', word);
    await page.waitForTimeout(400);
    await shot(`5-${word}`);
  }
  await press(page, 'Next word');
  await expect(page.locator('.ending')).toBeVisible();
  await page.waitForTimeout(400);
  await shot('6-ending');

  await press(page, 'Home');
  await press(page, 'Math');
  await press(page, 'Count'); // a tap would not count so soon after the page opened
  while (await page.locator('.group').getAttribute('data-total') !== '5') await press(page, 'Next group');
  await page.waitForTimeout(600); // the page has settled
  for (const i of [0, 1, 2]) await countThing(page, i);
  await expect(page.locator('.counted')).toHaveCount(3);
  await page.waitForTimeout(400);
  await shot('7-counting');
  for (const i of [3, 4]) await countThing(page, i);
  await expect(page.locator('.number')).toHaveText('5');
  await page.waitForTimeout(400);
  await shot('8-counted');
  while (await page.locator('.group').count()) await press(page, 'Next group');
  await expect(page.locator('.ending')).toBeVisible();
  await page.waitForTimeout(400);
  await shot('9-numbers');
  await stop?.();
});

// Builds the first word, after one wrong letter.
test('build', async ({ page, site }, info) => {
  test.setTimeout(60_000);
  const way = info.project.name.split(' ')[1];
  const shot = name => page.screenshot({ path: path.join(out, `${way}-${name}.jpg`), quality: 80, type: 'jpeg' });
  await inOrder(page);
  await page.goto(site);
  const stop = way === 'landscape' ? await record(page, path.join(out, 'frames', 'build')) : null;
  await page.getByRole('button', { name: 'Build words' }).click();
  await expectPictures(page);
  await page.waitForTimeout(3000); // the question is over
  await shot('build-1-question');
  const word = await page.locator('.build').getAttribute('data-build');
  const tap = letter => page.locator('.tile:enabled', { hasText: letter }).first().click();
  await tap(word.at(-1));
  await page.waitForTimeout(2500);
  for (const [at, letter] of [...word].entries()) {
    await expect(async () => { await tap(letter); await expect(page.locator('.place-for').nth(at)).toHaveText(letter, { timeout: 50 }); }).toPass({ intervals: [100] });
    if (!at) { await page.waitForTimeout(900); await shot('build-2-first-letter'); }
  }
  await expect(page.locator('button.glow')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(300);
  await shot('build-3-built');
  await page.evaluate(() => localStorage.setItem('settings', '{"fourLetters":true,"pictures":false}'));
  await page.reload();
  await press(page, 'Build words');
  await page.waitForTimeout(600);
  await shot('build-4-without-pictures');
  await stop?.();
});

// Solves the third puzzle of each math activity, after a wrong pick where there is one.
test('math', async ({ page, site }, info) => {
  test.setTimeout(120_000);
  const way = info.project.name.split(' ')[1];
  const shot = name => page.screenshot({ path: path.join(out, `${way}-${name}.jpg`), quality: 80, type: 'jpeg' });
  await page.goto(site);
  const stop = way === 'landscape' ? await record(page, path.join(out, 'frames', 'math')) : null;
  await page.getByRole('button', { name: 'Math' }).click();
  await expectPictures(page);
  await shot('math-0-page');
  await press(page, 'Home');
  for (const [i, [name, taps, help]] of [
    ['More or less?', '.side', 10000], ['Put together', '.pick', 7000], ['Take away', '.pick', 7000], ['What comes next?', '.picks .thing', 2000], ['Longer or shorter?', '.bar', 2000]].entries()) {
    await press(page, 'Math');
    await press(page, name);
    for (let n = 0; n < 2; n++) await press(page, 'Next puzzle');
    await page.waitForTimeout(3500); // the question is over
    await shot(`math-${i + 1}-${name.toLowerCase().replace('?', '').replaceAll(' ', '-')}`);
    const all = page.locator(taps);
    let solved = false;
    await expect(async () => {
      for (const one of await all.all()) {
        await one.click();
        await expect(page.locator('button.glow')).toBeVisible({ timeout: help }).then(() => { solved = true; }, () => {}); // how long the help can take
        if (solved) return;
      }
      throw new Error('not solved yet');
    }).toPass({ timeout: 40_000, intervals: [120] });
    await page.waitForTimeout(500);
    await shot(`math-${i + 1}-${name.toLowerCase().replace('?', '').replaceAll(' ', '-')}-solved`);
    await page.waitForTimeout(1200);
    while (await page.locator('.math').count()) await press(page, 'Next puzzle');
    await press(page, 'Home');
  }
  await stop?.();
});
