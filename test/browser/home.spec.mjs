import { test, expect, openWord, press } from './app.mjs';

// Eleven full sets, with made-up words, as the page will look when all the starter words are in.
const IDS = ['teacher', 'a1', 'a2', 'i1', 'i2', 'o1', 'o2', 'u1', 'u2', 'e1', 'e2'];
async function openFull(page, site) {
  await page.route('**/words.json', async route => {
    const json = await (await route.fetch()).json();
    json.words = IDS.flatMap(set => json.words.map(w => ({ ...w, set })));
    await route.fulfill({ json });
  });
  await page.goto(site);
}
const NAMES = ["Teacher's words", 'a 1', 'a 2', 'i 1', 'i 2', 'o 1', 'o 2', 'u 1', 'u 2', 'e 1', 'e 2'];

test('eleven tiles show in order, and all fit without scrolling', async ({ page, site }) => {
  const size = page.viewportSize();
  const mini = size.width > size.height ? { width: 1133, height: 700 } : { width: 744, height: 1089 };
  await openFull(page, site);
  const old = size.width > size.height ? { width: 1024, height: 748 } : { width: 768, height: 1004 };
  for (const { width, height } of [size, mini, old]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.tile')).toHaveCount(11);
    expect(await page.locator('.tile').evaluateAll(ts => ts.map(t => t.getAttribute('aria-label')))).toEqual(NAMES);
    const boxes = await Promise.all((await page.locator('.home button, .saving').all()).map(b => b.boundingBox()));
    for (const b of boxes) expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height).toBe(true);
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
      expect(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1).toBe(false);
    }
  }
});

test('the longest message for the adult fits beside or above the switches', async ({ page, site }) => {
  await page.setViewportSize({ width: 744, height: 1089 });
  await openFull(page, site);
  await page.locator('.saving').evaluate(p => { p.textContent = 'Not saved yet. Connect to the internet and open again.'; });
  expect((await page.locator('.saving').boundingBox()).height).toBeLessThan(60);
  const last = await page.locator('.tile').last().boundingBox(), first = await page.locator('.saving').boundingBox();
  expect(last.y + last.height).toBeLessThan(first.y);
});

test('tiles never show a picture that gives a word away', async ({ page, site }) => {
  await openFull(page, site);
  await expect(page.locator('.tile img')).toHaveCount(0);
  await expect(page.getByRole('button', { name: "Teacher's words" }).locator('svg')).toBeVisible();
});

test('a set with no finished words does not show', async ({ page, site }) => {
  await page.route('**/words.json', async route => {
    const list = await (await route.fetch()).json();
    await route.fulfill({ json: { ...list, words: list.words.filter(w => w.set === 'teacher') } });
  });
  await page.goto(site);
  await expect(page.locator('.tile')).toHaveCount(1);
});

test('the last set used is outlined, also after closing the app', async ({ page, site }) => {
  await openFull(page, site);
  await expect(page.locator('.tile[aria-current]')).toHaveCount(0);
  await page.getByRole('button', { name: 'i 2' }).click();
  await press(page, 'All words');
  await expect(page.locator('.tile[aria-current]')).toHaveAttribute('aria-label', 'i 2');
  await press(page, "Teacher's words");
  await page.unrouteAll();
  await page.goto(site);
  await expect(page.locator('.tile[aria-current]')).toHaveAttribute('aria-label', "Teacher's words");
});

test('the picture switch hides pictures, and is remembered', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await expect(page.locator('.picture')).toBeVisible();
  await press(page, 'All words');
  const pictures = page.getByRole('switch', { name: 'Pictures' });
  await expect(page.getByRole('switch')).toHaveCount(1);
  await expect(pictures).toHaveAttribute('aria-checked', 'true');
  await pictures.press('Enter');
  await openWord(page, site, 'bug');
  await expect(page.locator('.picture')).toHaveCount(0);
  await press(page, 'All words');
  await expect(pictures).toHaveAttribute('aria-checked', 'false');
});

for (const [name, saved] of [['damaged', '{oops'], ['nonsense', '{"pictures":"x","lastSet":{}}'], ['empty', 'null']]) {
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
