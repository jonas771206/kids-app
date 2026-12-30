import { test, expect, expectPictures, canFreeze, heard, expectHeard, openMath, press } from './app.mjs';

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const NAMES = ['More or less?', 'Put together', 'Take away', 'What comes next?', 'Longer or shorter?'];
const say = (...numbers) => numbers.map(n => `numbers/${WORDS[n - 1]}.mp3`);
const upTo = n => say(...Array.from({ length: n }, (_, i) => i + 1));
const played = page => page.evaluate(() => (document.body.dataset.played ?? '').trim());
const glow = page => page.locator('button.glow');

const last = page => played(page).then(p => p.split(' ').at(-1));
const quiet = 1600; // longer than any question

// Opens an activity, or the next puzzle of it, and waits until the question has begun: on a slow machine it can come late.
async function open(page, site, name) {
  await page.goto(site);
  await openMath(page, name);
  await expect(page.locator('.math')).toBeVisible();
  await expect.poll(() => played(page)).toMatch(/^(voice|numbers)\//);
  await page.waitForTimeout(500); // the page has settled
}
async function next(page) {
  await heard(page);
  await press(page, 'Next puzzle');
}
// A pick does nothing while a question or help is being said, so this taps until it counts.
const solve = (page, right) => expect(async () => {
  await right.click();
  await expect(glow(page)).toBeVisible({ timeout: 100 });
}).toPass({ timeout: 20000, intervals: [100] });
const sizes = page => page.locator('.side').evaluateAll(sides => sides.map(s => s.querySelectorAll('.thing').length));
const lengths = page => page.locator('.bar').evaluateAll(bars => bars.map(b => b.getBoundingClientRect().width));
const smallest = list => list.indexOf(Math.min(...list));
const largest = list => list.indexOf(Math.max(...list));
// The sum on the screen, and what the voice should say for it.
const parts = page => page.locator('.part .number').allTextContents().then(list => list.map(Number));
const asked = ([a, b], sign) => [...say(a), `voice/${sign}.mp3`, ...say(b), 'voice/equals.mp3'];

test('"123" shows all six activities, and home goes back', async ({ page, site }) => {
  await page.goto(site);
  await press(page, 'Math');
  for (const name of ['Count', ...NAMES]) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  await expectPictures(page);
  await press(page, 'Home');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});

test('more or less: asks one of the two on every puzzle, and the answer fits the question', async ({ page, site }) => {
  test.setTimeout(60_000);
  await open(page, site, 'More or less?');
  const asks = [];
  for (let at = 0; at < 6; at++) {
    await expect.poll(() => played(page)).toMatch(/^voice\/(more|less)\.mp3$/);
    const ask = await played(page);
    asks.push(ask);
    const totals = await sizes(page);
    const right = ask.includes('more') ? largest(totals) : smallest(totals);
    await page.waitForTimeout(quiet);
    await page.locator('.side').nth(right).click();
    await expect(page.locator('.side.right .number')).toHaveText(String(totals[right]));
    await expectHeard(page, [ask, ...say(totals[right])].join(' '));
    await next(page);
  }
  expect(new Set(asks).size).toBe(2);
});

test('nothing can be picked before the question has been said', async ({ page, site }) => {
  await open(page, site, 'More or less?');
  await next(page);
  // Inside the page, so that a slow machine cannot be late.
  await page.evaluate(() => { for (const side of document.querySelectorAll('.side')) side.click(); });
  await page.waitForTimeout(quiet + 500);
  await expect(glow(page)).toHaveCount(0);
  expect(await heard(page)).toMatch(/^voice\/(more|less)\.mp3$/);
});

test('more or less: after a wrong pick the voice counts both groups and asks again, and only then can the child pick again', async ({ page, site }) => {
  test.setTimeout(60_000);
  await open(page, site, 'More or less?');
  const ask = await played(page);
  const totals = await sizes(page);
  const right = ask.includes('more') ? largest(totals) : smallest(totals);
  await page.waitForTimeout(quiet);
  await heard(page);
  // Both inside the page, so that a slow machine cannot space the taps out.
  await page.evaluate(right => { const s = document.querySelectorAll('.side'); s[1 - right].click(); s[right].click(); }, right);
  await expect(glow(page)).toHaveCount(0);
  await expect.poll(() => played(page), { timeout: 20000 }).toBe([...upTo(totals[0]), ...upTo(totals[1]), ask].join(' '));
  await expect(page.locator('.side .number').nth(1)).toHaveText(String(totals[1]));
  await solve(page, page.locator('.side').nth(right));
});

for (const [name, sign, sum] of [['Put together', 'plus', (a, b) => a + b], ['Take away', 'minus', (a, b) => a - b]]) {
  test(`${sign}: says the sum on every puzzle, and shows the answer at the tap that picks it`, async ({ page, site }) => {
    test.setTimeout(60_000);
    await open(page, site, name);
    for (let at = 0; at < 2; at++) {
      const [a, b] = await parts(page);
      const answer = sum(a, b);
      await expect(page.locator('.part').first().locator('.thing')).toHaveCount(a);
      await expect(page.locator('.part').last().locator('.thing')).toHaveCount(b);
      await expect(page.locator('.pick')).toHaveCount(3);
      await expect(page.locator('.hole')).toHaveText('');
      await expect.poll(() => played(page), { timeout: 10000 }).toBe(asked([a, b], sign).join(' '));
      await page.waitForTimeout(quiet);
      await heard(page);
      const shown = await page.evaluate(answer => {
        [...document.querySelectorAll('.pick')].find(p => p.textContent === String(answer)).click();
        return document.querySelector('.equal .number').textContent;
      }, answer);
      expect(shown).toBe(String(answer));
      await expect.poll(() => played(page), { timeout: 10000 }).toBe([...asked([a, b], sign), ...say(answer)].join(' '));
      await next(page);
    }
  });

  test(`${sign}: a wrong pick counts the things that make the answer, and a number below the things can be heard`, async ({ page, site }) => {
    test.setTimeout(60_000);
    await open(page, site, name);
    const [a, b] = await parts(page);
    const answer = sum(a, b);
    await expect.poll(() => played(page), { timeout: 10000 }).toBe(asked([a, b], sign).join(' '));
    await page.waitForTimeout(quiet);
    await heard(page);
    await page.locator('.part .number').first().click();
    await expectHeard(page, say(a).join(' '));
    await heard(page);
    await page.locator('.pick').filter({ hasNotText: new RegExp(`^${answer}$`) }).first().click();
    await expect.poll(() => played(page), { timeout: 10000 }).toBe(upTo(answer).join(' '));
    await expect(page.locator('.hole')).toHaveText('');
    await expect(page.locator('.gone')).toHaveCount(sign === 'minus' ? 2 * b : 0);
    await solve(page, page.locator('.pick').filter({ hasText: new RegExp(`^${answer}$`) }));
  });
}

test('the signs are as large as the things', async ({ page, site }) => {
  await open(page, site, 'Put together');
  const width = async what => (await page.locator(what).first().boundingBox()).width;
  expect(await width('.sign')).toBeCloseTo(await width('.line .thing'), 0);
});

test('next: asks on every puzzle, a wrong pick asks again, the right one fills the gap and says the row', async ({ page, site }) => {
  test.setTimeout(60_000);
  await open(page, site, 'What comes next?');
  const row = await page.locator('.row img').evaluateAll(list => list.map(i => i.src.match(/(\w+)\.webp/)[1]));
  const answer = row[row.length - 2]; // the first puzzle always repeats two things
  const wrong = row[row.length - 1];
  await page.waitForTimeout(quiet);
  await heard(page);
  await page.getByRole('button', { name: wrong, exact: true }).click();
  await expectHeard(page, 'voice/next.mp3');
  await expect(page.locator('.hole')).toBeVisible();
  await solve(page, page.getByRole('button', { name: answer, exact: true }));
  await expect(page.locator('.hole')).toHaveCount(0);
  await expect.poll(() => played(page), { timeout: 15000 }).toBe(['voice/next.mp3', ...[...row, answer].map(t => `words/${t}.mp3`)].join(' '));
  for (let at = 1; at < 6; at++) {
    await next(page);
    await expectHeard(page, 'voice/next.mp3');
  }
});

test('longer or shorter: asks one of the two on every puzzle, and again after a wrong pick', async ({ page, site }) => {
  test.setTimeout(60_000);
  await open(page, site, 'Longer or shorter?');
  const asks = [];
  for (let at = 0; at < 6; at++) {
    await expect.poll(() => played(page)).toMatch(/^voice\/(long|short)\.mp3$/);
    const ask = await played(page);
    asks.push(ask);
    const right = ask.includes('long') ? largest(await lengths(page)) : smallest(await lengths(page));
    if (at === 0) {
      const starts = await page.locator('.bar').evaluateAll(bars => bars.map(b => b.getBoundingClientRect().left));
      expect(starts[0]).toBe(starts[1]);
      await page.waitForTimeout(quiet);
      await page.locator('.bar').nth(1 - right).click();
      await expectHeard(page, `${ask} ${ask}`);
      await expect(glow(page)).toHaveCount(0);
    }
    await solve(page, page.locator('.bar').nth(right));
    await expect.poll(() => last(page)).toBe(ask.replace('.mp3', 'er.mp3'));
    await next(page);
  }
  expect(new Set(asks).size).toBe(2);
});

test('leaving while the voice says a sum says nothing more', async ({ page, site }) => {
  await open(page, site, 'Put together');
  await press(page, 'Home');
  await heard(page);
  await page.waitForTimeout(1500);
  expect(await heard(page)).toBe('');
});

test('the count goes on after the iPad was locked in the middle of it', async ({ page, site }) => {
  test.setTimeout(60_000);
  await canFreeze(page);
  await open(page, site, 'More or less?');
  const ask = await played(page);
  const totals = await sizes(page);
  const wrong = ask.includes('more') ? smallest(totals) : largest(totals);
  await page.waitForTimeout(quiet);
  await heard(page);
  await page.evaluate(wrong => { window.testAudio.frozen = true; document.querySelectorAll('.side')[wrong].click(); document.dispatchEvent(new Event('visibilitychange')); }, wrong);
  await page.locator('.place').click(); // any touch wakes the sound
  await expect.poll(() => played(page), { timeout: 20000 }).toBe([...upTo(totals[0]), ...upTo(totals[1]), ask].join(' '));
});

test('a double tap on an activity picks nothing in it', async ({ page, site }) => {
  await open(page, site, 'Longer or shorter?'); // also wakes the sound
  await press(page, 'Home');
  await press(page, 'Math');
  await page.evaluate(() => {
    document.querySelector('[aria-label="Longer or shorter?"]').click();
    for (const bar of document.querySelectorAll('.bar')) {
      bar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      bar.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    }
  });
  await expect(page.locator('.bar')).toHaveCount(2);
  await expect(glow(page)).toHaveCount(0);
});

for (const name of NAMES) {
  test(`${name} six puzzles fit the screen, then the ending`, async ({ page, site }) => {
    await page.goto(site);
    await openMath(page, name);
    const { width, height } = page.viewportSize();
    const screens = [{ width, height }, width > height ? { width: 1024, height: 748 } : { width: 744, height: 1089 }];
    for (let round = 0; round < 3; round++) { // chance picks the puzzles, so look at more than one round
      for (let at = 0; at < 6; at++) {
        await expect(page.locator('.math')).toHaveAttribute('data-position', String(at));
        await expectPictures(page);
        for (const size of screens) {
          await page.setViewportSize(size);
          const found = await page.evaluate(() => {
            // As it looks at the end, when there is most to show.
            for (const n of document.querySelectorAll('.number')) n.textContent ||= '10';
            const box = n => { const { left, top, right, bottom } = n.getBoundingClientRect(); return { left, top, right, bottom }; };
            return { buttons: [...document.querySelectorAll('.math button')].map(box), shown: [...document.querySelectorAll('.math .thing, .math .number, .math .sign, .row .hole')].map(box) };
          });
          for (const b of [...found.buttons, ...found.shown]) expect(b.left >= 0 && b.top >= 0 && b.right <= size.width && b.bottom <= size.height, `puzzle ${at} on screen`).toBe(true);
          for (const b of found.buttons) expect(Math.min(b.right - b.left, b.bottom - b.top)).toBeGreaterThanOrEqual(60);
          for (const list of Object.values(found)) {
            for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) expect(Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1, `puzzle ${at}: nothing overlaps`).toBe(false);
          }
        }
        await press(page, 'Next puzzle');
      }
      await expect(page.locator('.prize')).toHaveCount(6);
      await expectPictures(page);
      await heard(page);
      await page.locator('.prize').last().press('Enter');
      await expect.poll(() => heard(page)).toMatch(/\.mp3$/);
      await press(page, 'More puzzles');
    }
  });
}
