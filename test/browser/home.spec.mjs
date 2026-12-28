import { test, expect, expectPictures, openWord, press } from './app.mjs';

const start = page => page.getByRole('button', { name: 'Start' });

test('one button for words and one for counting, and everything fits without scrolling', async ({ page, site }) => {
  const size = page.viewportSize();
  const wide = size.width > size.height;
  await page.goto(site);
  await page.locator('.saving').evaluate(p => { p.textContent = 'Not saved yet. Connect to the internet and open again.'; }); // the longest message
  for (const [width, height] of [[size.width, size.height], wide ? [1133, 700] : [744, 1089], wide ? [1024, 748] : [768, 1004]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.home button:not(.switch)')).toHaveCount(2);
    for (const name of ['Start', 'Count']) {
      const big = await page.getByRole('button', { name }).boundingBox();
      expect(Math.min(big.width, big.height), name).toBeGreaterThan(250);
    }
    const boxes = await Promise.all((await page.locator('.home button, .saving').all()).map(b => b.boundingBox()));
    for (const b of boxes) expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height).toBe(true);
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
      expect(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1).toBe(false);
    }
  }
});

test('every picture and background of the first page, a word and an ending arrives', async ({ page, site }) => {
  await page.goto(site);
  await expectPictures(page);
  await openWord(page, site, 'bug');
  await expectPictures(page);
  while (await page.locator('.word').count()) await press(page, 'Next word');
  await expectPictures(page);
});

test('the friends and clouds never cover a button', async ({ page, site }) => {
  await page.goto(site);
  for (const name of ['Start', 'Count']) {
    const button = page.getByRole('button', { name });
    const { x, y, width } = await button.boundingBox();
    await expectPictures(page);
    for (const at of [0.2, 0.5, 0.8]) {
      expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('button')?.getAttribute('aria-label'), [x + width * at, y + 14])).toBe(name);
    }
  }
});

// Goes through a round and returns its words.
async function round(page) {
  const words = [];
  while (await page.locator('.word').count()) {
    words.push(await page.locator('.word').getAttribute('data-word'));
    await press(page, 'Next word');
  }
  return words;
}

test('each start brings six words from the whole library, and none comes back too soon', async ({ page, site }) => {
  await page.goto(site);
  const words = [];
  for (let i = 0; i < 3; i++) {
    await start(page).press('Enter');
    const six = await round(page);
    expect(six).toHaveLength(6);
    words.push(...six);
    await press(page, 'Home');
  }
  expect(new Set(words).size).toBe(18);
  const places = await page.evaluate(async words => { const all = (await (await fetch('./words.json')).json()).words.map(w => w.word); return words.map(w => all.indexOf(w)); }, words);
  expect(Math.max(...places) - Math.min(...places)).toBeGreaterThan(40); // from all over the list
});

test('the picture switch hides pictures, and is remembered', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await expect(page.locator('.picture')).toBeVisible();
  await press(page, 'Home');
  const pictures = page.getByRole('switch', { name: 'Pictures' });
  await expect(page.getByRole('switch')).toHaveCount(1);
  await expect(pictures).toHaveAttribute('aria-checked', 'true');
  await pictures.press('Enter');
  await openWord(page, site, 'bug');
  await expect(page.locator('.picture')).toHaveCount(0);
  await press(page, 'Home');
  await expect(pictures).toHaveAttribute('aria-checked', 'false');
});

for (const [name, saved] of [['damaged', '{oops'], ['nonsense', '{"pictures":"x","old":{}}'], ['empty', 'null']]) {
  test(`opens when the saved settings are ${name}`, async ({ page, site }) => {
    await page.addInitScript(s => localStorage.setItem('settings', s), saved);
    await openWord(page, site, 'bug');
    await expect(page.locator('.picture')).toBeVisible();
  });
}

test('opens when saving settings is blocked', async ({ page, site }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  await openWord(page, site, 'bug');
  await expect(page.locator('.picture')).toBeVisible();
});
