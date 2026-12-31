import { test, expect, expectPictures, canFreeze, countThing, heard, expectHeard, inOrder, openMath, press } from './app.mjs';

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const things = page => page.locator('.thing');
const said = n => WORDS.slice(0, n).map(w => `numbers/${w}.mp3`);

// Without chance the groups are 1 to 6. With "large" they are 5 to 10, by taking the pack from its other end.
async function open(page, site, { large = false } = {}) {
  if (large) await page.addInitScript(() => { const { splice } = Array.prototype; Array.prototype.splice = function (at, n) { return splice.call(this, this[0] === 1 ? 4 : at, n); }; });
  await inOrder(page);
  await page.goto(site);
  await openMath(page, 'Count');
  await expect(things(page).first()).toBeVisible();
  await page.waitForTimeout(500); // the page has settled
}
// Goes to a group and waits for its "Tap and count", so that a late one is not mistaken for something else.
async function toGroup(page, n) {
  while (Number(await page.locator('.group').getAttribute('data-total')) !== n) {
    await heard(page);
    await press(page, 'Next group');
  }
  await expect.poll(() => page.evaluate(() => document.body.dataset.played ?? '')).toContain('voice/count.mp3');
}

test('counts in any order, then shows the number and says it again', async ({ page, site }) => {
  await open(page, site);
  await expectHeard(page, 'voice/count.mp3');
  await toGroup(page, 3);
  await page.waitForTimeout(500);
  await heard(page);
  for (const [n, i] of [2, 0, 1].entries()) {
    await expect(page.locator('.number')).toHaveText('');
    await expect(page.locator('.glow')).toHaveCount(0);
    await countThing(page, i);
    await expect(page.locator('.counted')).toHaveCount(n + 1);
    await expectHeard(page, said(n + 1).join(' '));
  }
  await expect(page.locator('.number')).toHaveText('3');
  await expectHeard(page, [...said(3), 'numbers/three.mp3'].join(' '));
  await expect(page.locator('button.glow')).toHaveAttribute('aria-label', 'Next group');
});

test('the number is there as soon as the last thing is tapped, and "next" glows after it is said again', async ({ page, site }) => {
  await open(page, site);
  await toGroup(page, 3);
  await page.waitForTimeout(500);
  await countThing(page, 0);
  await countThing(page, 1);
  await expect(page.locator('.number')).toBeHidden();
  // Inside the page, so that a slow machine cannot give the number more time.
  const shown = await page.evaluate(async () => {
    const last = document.querySelectorAll('.thing')[2];
    while (!last.classList.contains('counted')) { last.click(); await new Promise(requestAnimationFrame); if (last.classList.contains('counted')) break; }
    return { number: document.querySelector('.number').textContent, glow: document.querySelectorAll('.glow').length };
  });
  expect(shown).toEqual({ number: '3', glow: 0 });
  await expect(page.locator('.number')).toBeVisible();
  const number = await page.locator('.number').boundingBox();
  const field = await page.locator('.rows').boundingBox();
  const { width, height } = page.viewportSize();
  if (width > height) expect(number.x).toBeGreaterThan(field.x + field.width); // on the right
  await expect(page.locator('button.glow')).toHaveAttribute('aria-label', 'Next group');
});

test('quick taps do not hurry the numbers', async ({ page, site }) => {
  await open(page, site);
  await toGroup(page, 3);
  await page.waitForTimeout(500);
  await heard(page);
  // Inside the page, so that a slow machine cannot space the taps out.
  await page.evaluate(() => { for (const thing of document.querySelectorAll('.thing')) thing.click(); });
  await expect(page.locator('.counted')).toHaveCount(1);
  await page.waitForTimeout(1200);
  expect(await heard(page)).toBe('numbers/one.mp3');
  await countThing(page, 1);
  await expectHeard(page, 'numbers/two.mp3');
});

test('counting goes on after the iPad was locked in the middle of a number', async ({ page, site }) => {
  await canFreeze(page);
  await open(page, site);
  await toGroup(page, 3);
  await page.waitForTimeout(500);
  await heard(page); // what was said on the way here does not matter
  await page.evaluate(() => { window.testAudio.frozen = true; document.querySelector('.thing').click(); document.dispatchEvent(new Event('visibilitychange')); });
  await things(page).nth(1).click();
  await expect(page.locator('.counted')).toHaveCount(2);
  await expectHeard(page, 'numbers/one.mp3 numbers/two.mp3');
});

test('every group says "Tap and count"', async ({ page, site }) => {
  await open(page, site);
  for (let i = 0; i < 6; i++) {
    await expectHeard(page, 'voice/count.mp3');
    await heard(page);
    await press(page, 'Next group');
  }
  await expect(page.locator('.ending')).toBeVisible();
});

test('a thing counts only once', async ({ page, site }) => {
  await open(page, site);
  await toGroup(page, 2);
  await page.waitForTimeout(500);
  await heard(page);
  for (let i = 0; i < 3; i++) await things(page).first().click();
  await page.waitForTimeout(1200);
  expect(await heard(page)).toBe('numbers/one.mp3');
  await expect(page.locator('.number')).toHaveText('');
});

// Both of these act inside the page. From out here, a slow machine can take longer than the moment they are about.
test('a second tap on the start button does not count anything', async ({ page, site }) => {
  await open(page, site); // also wakes the sound, so that a touch would count at once
  await press(page, 'Home');
  await press(page, 'Math');
  await page.evaluate(() => {
    document.querySelector('[aria-label=Count]').click();
    const thing = document.querySelector('.thing');
    thing.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    thing.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
  });
  await expect(things(page)).toHaveCount(1);
  await expect(page.locator('.counted')).toHaveCount(0);
});

test('leaving during the last number says nothing more', async ({ page, site }) => {
  await open(page, site);
  await page.evaluate(() => {
    new MutationObserver((_, watching) => {
      if (!document.body.dataset.played.includes('numbers/one.mp3')) return;
      watching.disconnect();
      document.querySelector('[aria-label="Next group"]').click();
    }).observe(document.body, { attributes: true, attributeFilter: ['data-played'] });
  });
  await things(page).first().click();
  await expect(things(page)).toHaveCount(2);
  await page.waitForTimeout(1500);
  expect((await heard(page)).match(/numbers/g)).toHaveLength(1);
  await expect(page.locator('.number')).toHaveText('');
});

test('turning the iPad keeps what is counted', async ({ page, site }) => {
  await open(page, site);
  await toGroup(page, 4);
  await page.waitForTimeout(500);
  await things(page).nth(1).click();
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await expect(page.locator('.counted')).toHaveCount(1);
});

test('six groups from small to large, then their numbers', async ({ page, site }) => {
  await page.goto(site);
  await openMath(page, 'Count');
  const totals = [], kinds = [];
  while (await page.locator('.group').count()) {
    const total = Number(await page.locator('.group').getAttribute('data-total'));
    await expect(things(page)).toHaveCount(total);
    await expectPictures(page);
    totals.push(total);
    kinds.push(await things(page).first().getAttribute('aria-label'));
    await press(page, 'Next group');
  }
  expect(totals).toHaveLength(6);
  expect(new Set(totals).size).toBe(6);
  expect(new Set(kinds).size).toBe(6);
  expect(totals).toEqual([...totals].sort((a, b) => a - b));
  await expect(page.locator('.prize')).toHaveText(totals.map(String));
  await heard(page);
  await page.getByRole('button', { name: String(totals[5]), exact: true }).press('Enter');
  await expectHeard(page, `numbers/${WORDS[totals[5] - 1]}.mp3`);
  await press(page, 'More groups');
  await expect(page.locator('.group')).toBeVisible();
});

test('every group from 5 to 10 is large enough to touch, on screen, and clear of the buttons', async ({ page, site }) => {
  await open(page, site, { large: true });
  const size = page.viewportSize();
  const sizes = [size, size.width > size.height ? { width: 1024, height: 748 } : { width: 744, height: 1089 }];
  for (const total of [5, 6, 7, 8, 9, 10]) {
    await toGroup(page, total);
    for (const at of sizes) {
      await page.setViewportSize(at);
      await page.locator('.number').evaluate((n, total) => { n.textContent = total; }, total);
      const number = await page.locator('.number').boundingBox();
      const field = await page.locator('.rows').boundingBox();
      expect(number.x >= 10 && number.x + number.width <= at.width - 10, `${total} on screen`).toBe(true);
      expect(number.x >= field.x + field.width + 10 || number.y >= field.y + field.height, `${total} clear of the things`).toBe(true);
      const boxes = await Promise.all((await page.locator('.group button').all()).map(b => b.boundingBox()));
      for (const [i, a] of boxes.entries()) {
        expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(60);
        expect(a.x >= 0 && a.y >= 0 && a.x + a.width <= at.width && a.y + a.height <= at.height).toBe(true);
        for (const b of boxes.slice(i + 1)) expect(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1).toBe(false);
      }
    }
  }
});
