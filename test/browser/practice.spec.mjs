import { test, expect, heard, expectHeard, arrow, arrive, press } from './app.mjs';

// Opens the teacher's words with practice alone switched on.
async function start(page, site, { pictures = true } = {}) {
  await page.addInitScript(s => localStorage.setItem('settings', s), JSON.stringify({ alone: true, pictures }));
  await page.goto(site);
  await page.getByRole('button', { name: "Teacher's words" }).click();
}
const next = page => press(page, 'Next word');
const glowing = page => page.locator('.glow');
const tap = async (page, i) => { await page.locator('.letter').nth(i).click(); await expect.poll(() => heard(page)).toMatch(/^letters\//); };
async function slide(page) {
  const { x, y } = await arrow(page);
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x[3], y);
  await arrive(page, 3);
  await page.mouse.up();
}

test('the first word: dots, arrow, then the next button, with the voice', async ({ page, site }) => {
  await start(page, site);
  await expectHeard(page, 'voice/tap.mp3');
  await heard(page);
  for (const i of [0, 1, 2]) {
    await expect(glowing(page)).toHaveCount(1);
    await expect(page.locator('.letter').nth(i).locator('.dot.glow')).toBeVisible();
    if (i < 2) await tap(page, i);
  }
  await heard(page);
  await page.locator('.letter').nth(2).click();
  await expectHeard(page, 'letters/d.mp3 voice/slide.mp3'); // the voice waits for the letter
  await expect(page.locator('.knob.glow')).toBeVisible();
  await expect(glowing(page)).toHaveCount(1);
  await slide(page);
  await expect(page.locator('button.glow')).toHaveAttribute('aria-label', 'Next word');
  await expect(glowing(page)).toHaveCount(1);
  expect(await heard(page)).toMatch(/words\/red\.mp3$/);
});

test('the picture stays hidden until the word is built, and nothing moves when it appears', async ({ page, site }) => {
  await start(page, site);
  await next(page); // bed
  await expect(page.locator('.word')).toHaveAttribute('data-word', 'bed');
  await heard(page);
  const picture = page.locator('.picture');
  await expect(picture.locator('img')).toBeHidden();
  const panel = await page.locator('.card').boundingBox();
  await page.mouse.click(panel.x + 100, panel.y + 100);
  await page.waitForTimeout(300);
  expect(await heard(page)).toBe(''); // touching the empty side gives nothing away
  await expect(page.getByRole('switch')).toHaveCount(0);
  const before = await page.locator('.word').boundingBox();
  for (const i of [0, 1, 2]) await tap(page, i);
  await slide(page);
  await expect(picture.locator('img')).toBeVisible();
  expect(await page.locator('.word').boundingBox()).toEqual(before);
  await page.waitForTimeout(900);
  await heard(page);
  await page.getByRole('button', { name: 'Hear the word' }).click();
  await expectHeard(page, 'words/bed.mp3');
});

test('later words are not announced', async ({ page, site }) => {
  await start(page, site);
  await next(page);
  await expect(page.locator('.word')).toHaveAttribute('data-word', 'bed');
  await page.waitForTimeout(200);
  await heard(page);
  await page.waitForTimeout(1500);
  expect(await heard(page)).toBe('');
});

test('the reminder comes after 8 quiet seconds, and is not heard once the word is left', async ({ page, site }) => {
  await page.clock.install();
  await start(page, site);
  await next(page);
  await expect(page.locator('.word')).toHaveAttribute('data-word', 'bed');
  await page.clock.runFor(300);
  await heard(page);
  await page.clock.runFor(8000);
  await expectHeard(page, 'voice/tap.mp3');
  await heard(page);
  await next(page);
  await press(page, 'All words');
  await page.clock.runFor(20000);
  await page.waitForTimeout(300);
  expect(await heard(page)).toBe('');
});

async function toTheEnd(page) {
  for (let i = 0; i < 6; i++) await next(page);
  await expect(page.locator('.ending')).toBeVisible();
  await heard(page);
}

test('the ending shows every word, with pictures even when they are off, and says them', async ({ page, site }) => {
  await start(page, site, { pictures: false });
  await expect(page.locator('.picture')).toHaveCount(0);
  await toTheEnd(page);
  await expect(page.locator('.prize')).toHaveCount(6);
  await expect(page.locator('.prize img')).toHaveCount(3);
  await expect(page.locator('.prize', { hasText: 'red' })).toBeVisible();
  await press(page, 'hug');
  await expectHeard(page, 'words/hug.mp3');
  const { width, height } = page.viewportSize();
  for (const b of await page.locator('.ending button').all()) {
    const box = await b.boundingBox();
    expect(box.width >= 60 && box.height >= 60 && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height).toBe(true);
  }
});

test('a double tap on next does not skip a word, or the ending', async ({ page, site }) => {
  await start(page, site);
  const twice = async () => {
    const b = await page.getByRole('button', { name: 'Next word' }).boundingBox();
    const at = [b.x + b.width / 2, b.y + b.height / 2];
    await page.mouse.click(...at);
    await page.waitForTimeout(150);
    await page.mouse.click(...at);
    await page.waitForTimeout(500);
  };
  await page.waitForTimeout(500);
  for (const word of ['bed', 'bug', 'hug', 'dug', 'tug']) {
    await twice();
    await expect(page.locator('.word')).toHaveAttribute('data-word', word);
  }
  await heard(page);
  for (const i of [0, 1, 2]) await tap(page, i); // the last word is built, as a child would
  await slide(page);
  await expect(page.locator('button.glow')).toBeVisible();
  await twice();
  await expect(page.locator('.ending')).toBeVisible();
});

test('the reminder still comes when a slide or a turn of the iPad cut the last letter off', async ({ page, site }) => {
  await page.clock.install();
  await start(page, site);
  await next(page);
  await expect(page.locator('.word')).toHaveAttribute('data-word', 'bed');
  await page.locator('.letter').first().click();
  await page.evaluate(() => dispatchEvent(new Event('resize'))); // cuts the letter off
  await page.clock.runFor(300);
  await heard(page);
  await page.clock.runFor(8000);
  await expectHeard(page, 'voice/tap.mp3');
});

test('from the ending, the set can be done again, or left', async ({ page, site }) => {
  await start(page, site);
  await toTheEnd(page);
  await press(page, 'Again');
  await expect(page.locator('.word')).toHaveAttribute('data-word', 'red');
  await expectHeard(page, 'voice/tap.mp3');
  await toTheEnd(page);
  await press(page, 'All words');
  await expect(page.locator('.tile').first()).toBeVisible();
});

test('with an adult there is no glow, voice or ending', async ({ page, site }) => {
  await page.goto(site);
  await page.getByRole('button', { name: "Teacher's words" }).click();
  await expect(glowing(page)).toHaveCount(0);
  for (let i = 0; i < 6; i++) await next(page);
  await expect(page.locator('.tile').first()).toBeVisible();
  expect(await heard(page)).toBe('');
});

test('with reduced motion the glow is a steady ring', async ({ page, site }) => {
  await start(page, site);
  const style = () => glowing(page).evaluate(n => { const s = getComputedStyle(n); return [s.animationName, s.boxShadow]; });
  expect((await style())[0]).toBe('glow');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const [animation, ring] = await style();
  expect(animation).toBe('none');
  expect(ring).not.toBe('none');
});
