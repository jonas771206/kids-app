import { test, expect, expectPictures, canFreeze, countThing, heard, expectHeard, inOrder, openMath, press } from './app.mjs';

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const NAMES = ['Which has more?', 'Put together', 'Take away', 'What comes next?', 'Which is longer?'];
const say = (...numbers) => numbers.map(n => `numbers/${WORDS[n - 1]}.mp3`);
const upTo = n => say(...Array.from({ length: n }, (_, i) => i + 1));
const played = page => page.evaluate(() => (document.body.dataset.played ?? '').trim());
const glow = page => page.locator('button.glow');

async function open(page, site, name) {
  await page.goto(site);
  await openMath(page, name);
  await expect(page.locator('.math')).toBeVisible();
  await expect.poll(() => played(page)).toMatch(/^voice\//); // on a slow machine the first question can come late, and be mistaken for the next one
  await page.waitForTimeout(500); // the page has settled
}
const sizes = page => page.locator('.side').evaluateAll(sides => sides.map(s => s.querySelectorAll('.thing').length));
const lengths = page => page.locator('.bar').evaluateAll(bars => bars.map(b => b.getBoundingClientRect().width));
const largest = list => list.indexOf(Math.max(...list));
// A parent wants to see the answer at the very tap that finishes it. Looks inside the page, straight after the touch.
const atOnce = (page, i, answer) => expect(async () => {
  expect(await page.evaluate(i => {
    document.querySelectorAll('.thing')[i].click();
    return document.querySelector('.result.shown .number')?.textContent;
  }, i)).toBe(answer);
}).toPass({ intervals: [100] });
const numbers = page => page.locator('.number.small').allTextContents().then(list => list.map(Number));

test('"123" shows all six activities, and home goes back', async ({ page, site }) => {
  await page.goto(site);
  await press(page, 'Math');
  for (const name of ['Count', ...NAMES]) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  await expectPictures(page);
  await press(page, 'Home');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});

test('more: the bigger group is right, and its number is said', async ({ page, site }) => {
  await open(page, site, 'Which has more?');
  await expectHeard(page, 'voice/more.mp3');
  await heard(page);
  const totals = await sizes(page);
  await page.locator('.side').nth(largest(totals)).click();
  await expect(glow(page)).toBeVisible();
  await expect(page.locator('.side.right .number')).toHaveText(String(Math.max(...totals)));
  await expectHeard(page, say(Math.max(...totals)).join(' '));
});

test('more: after a wrong pick the voice counts both groups, and only then can the child pick again', async ({ page, site }) => {
  await open(page, site, 'Which has more?');
  await heard(page);
  const totals = await sizes(page);
  const right = largest(totals);
  // Both inside the page, so that a slow machine cannot space the taps out.
  await page.evaluate(right => { const s = document.querySelectorAll('.side'); s[1 - right].click(); s[right].click(); }, right);
  await expect(glow(page)).toHaveCount(0);
  await expect.poll(() => played(page), { timeout: 15000 }).toBe([...upTo(totals[0]), ...upTo(totals[1])].join(' '));
  await expect(page.locator('.side .number').nth(1)).toHaveText(String(totals[1]));
  await expect(async () => {
    await page.locator('.side').nth(right).click();
    await expect(glow(page)).toBeVisible({ timeout: 100 });
  }).toPass();
});

test('add: each group is counted on its own, then all of them together', async ({ page, site }) => {
  await inOrder(page); // the first sum is 1 + 1, the second 2 + 1
  await open(page, site, 'Put together');
  await expectHeard(page, 'voice/count.mp3');
  await press(page, 'Next puzzle');
  await page.waitForTimeout(500);
  await heard(page);
  await page.locator('.thing').nth(2).click(); // belongs to the second group: too early
  await expect(page.locator('.counted')).toHaveCount(0);
  for (const i of [1, 0]) await countThing(page, i);
  await expect(page.locator('.number.small').first()).toHaveText('2');
  await expect(page.locator('.result')).toBeHidden();
  await atOnce(page, 2, '3');
  await expect(page.locator('.number.small').nth(1)).toHaveText('1');
  await expect(glow(page)).toBeVisible({ timeout: 15000 });
  await expectHeard(page, say(1, 2, 1, 1, 2, 3, 3).join(' '));
});

test('take: any things can go away, then the rest are counted', async ({ page, site }) => {
  await inOrder(page); // 2 - 1, 3 - 2, 4 - 3
  await open(page, site, 'Take away');
  await press(page, 'Next puzzle');
  await expect.poll(() => played(page)).toMatch(/voice\/taketwo\.mp3$/); // said on every puzzle, because the number changes
  await page.waitForTimeout(500);
  expect(await numbers(page)).toEqual([3, 2]);
  await heard(page);
  const gone = i => expect(async () => {
    await page.locator('.thing').nth(i).click();
    await expect(page.locator('.thing').nth(i)).toHaveClass(/gone/, { timeout: 50 });
  }).toPass({ intervals: [100] });
  await gone(2);
  await gone(0);
  await expectHeard(page, [...say(1, 2), 'voice/left.mp3'].join(' '));
  await page.locator('.thing').nth(0).click(); // gone already
  await expect(page.locator('.result')).toBeHidden();
  await page.waitForTimeout(1500); // the question is over
  await atOnce(page, 1, '1');
  await expect(page.locator('.gone')).toHaveCount(2);
  await expectHeard(page, [...say(1, 2), 'voice/left.mp3', ...say(1, 1)].join(' '));
});

test('next: a wrong pick asks again, the right one fills the gap and says the row', async ({ page, site }) => {
  await open(page, site, 'What comes next?');
  await heard(page);
  const row = await page.locator('.row img').evaluateAll(list => list.map(i => i.src.match(/(\w+)\.webp/)[1]));
  const answer = row[row.length - 2]; // the first puzzle always repeats two things
  const wrong = row[row.length - 1];
  await page.getByRole('button', { name: wrong, exact: true }).click();
  await expectHeard(page, 'voice/next.mp3');
  await expect(page.locator('.hole')).toBeVisible();
  await expect(async () => {
    await page.getByRole('button', { name: answer, exact: true }).click();
    await expect(page.locator('.hole')).toHaveCount(0, { timeout: 100 });
  }).toPass();
  await expect(glow(page)).toBeVisible();
  await expect.poll(() => played(page), { timeout: 15000 }).toBe(['voice/next.mp3', ...[...row, answer].map(t => `words/${t}.mp3`)].join(' '));
});

test('long: a wrong pick asks again, and the longer bar is right', async ({ page, site }) => {
  await open(page, site, 'Which is longer?');
  await heard(page);
  const right = largest(await lengths(page));
  const starts = await page.locator('.bar').evaluateAll(bars => bars.map(b => b.getBoundingClientRect().left));
  expect(starts[0]).toBe(starts[1]);
  await page.locator('.bar').nth(1 - right).click();
  await expectHeard(page, 'voice/long.mp3');
  await expect(glow(page)).toHaveCount(0);
  await expect(async () => {
    await page.locator('.bar').nth(right).click();
    await expect(glow(page)).toBeVisible({ timeout: 100 });
  }).toPass();
  await expectHeard(page, 'voice/long.mp3 voice/longer.mp3');
});

test('leaving while the voice counts says nothing more', async ({ page, site }) => {
  await open(page, site, 'Which has more?');
  await heard(page);
  const right = largest(await sizes(page));
  await page.locator('.side').nth(1 - right).click();
  await expect.poll(() => played(page)).toContain('numbers/one.mp3');
  await press(page, 'Home');
  await heard(page);
  await page.waitForTimeout(1500);
  expect(await heard(page)).toBe('');
});

test('the count goes on after the iPad was locked in the middle of it', async ({ page, site }) => {
  await canFreeze(page);
  await open(page, site, 'Which has more?');
  await heard(page);
  const totals = await sizes(page);
  const right = largest(totals);
  await page.evaluate(wrong => { window.testAudio.frozen = true; document.querySelectorAll('.side')[wrong].click(); document.dispatchEvent(new Event('visibilitychange')); }, 1 - right);
  await page.locator('.place').click(); // any touch wakes the sound
  await expect.poll(() => played(page), { timeout: 15000 }).toBe([...upTo(totals[0]), ...upTo(totals[1])].join(' '));
});

test('a double tap on an activity picks nothing in it', async ({ page, site }) => {
  await open(page, site, 'Which is longer?'); // also wakes the sound
  await press(page, 'Home');
  await press(page, 'Math');
  await page.evaluate(() => {
    document.querySelector('[aria-label="Which is longer?"]').click();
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
            document.querySelector('.result')?.classList.add('shown');
            const box = n => { const { left, top, right, bottom } = n.getBoundingClientRect(); return { left, top, right, bottom }; };
            return { buttons: [...document.querySelectorAll('.math button')].map(box), shown: [...document.querySelectorAll('.math .thing, .math .number, .math .sign, .math .hole')].map(box) };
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
