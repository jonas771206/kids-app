import { test, expect, expectPictures, openWord, press } from './app.mjs';

const start = page => page.getByRole('button', { name: 'Start' });

test('one button each for reading words, building words and math, and everything fits without scrolling', async ({ page, site }) => {
  const size = page.viewportSize();
  const wide = size.width > size.height;
  await page.goto(site);
  await page.locator('.saving').evaluate(p => { p.textContent = 'Not saved yet. Connect to the internet and open again.'; }); // the longest message
  for (const [width, height] of [[size.width, size.height], wide ? [1133, 700] : [744, 1089], wide ? [1024, 748] : [768, 1004]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.home button:not(.switch)')).toHaveCount(3);
    for (const name of ['Start', 'Build words', 'Math']) {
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
  for (const name of ['Start', 'Build words', 'Math']) {
    const button = page.getByRole('button', { name });
    const { x, y, width } = await button.boundingBox();
    await expectPictures(page);
    for (const at of [0.2, 0.5, 0.8]) {
      expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('button')?.getAttribute('aria-label'), [x + width * at, y + 14])).toBe(name);
    }
  }
});

test('a touch on a friend does the same as its button', async ({ page, site }) => {
  for (const [i, opened] of ['.word', '.build', '.menu'].entries()) {
    await page.goto(site);
    await expectPictures(page);
    const { x, y, width, height } = await page.locator('.friend').nth(i).boundingBox();
    await page.touchscreen.tap(x + width / 2, y + height / 2);
    await expect(page.locator(opened)).toBeVisible();
  }
});

test('just after the first page opens, a second tap does nothing, also on a friend', async ({ page, site }) => {
  await page.goto(site);
  await press(page, 'Start');
  await expect(page.locator('.word')).toBeVisible();
  // Inside the page, so that a slow machine cannot be late.
  const opened = await page.evaluate(() => {
    const tap = node => node.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    document.querySelector('[aria-label=Home]').click();
    return [...document.querySelectorAll('.friend, .start')].map(node => { tap(node); return !document.querySelector('.home'); });
  });
  expect(opened).toEqual(Array(6).fill(false));
});

test('with reduced motion, pressing a button does not move it', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(site);
  for (const pressed of ['.friend', '.start']) for (const i of [0, 1, 2]) {
    const button = page.locator('.start').nth(i);
    const before = await button.boundingBox();
    const { x, y, width, height } = await page.locator(pressed).nth(i).boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    expect(await button.boundingBox()).toEqual(before);
    await page.mouse.move(1, 1); // let go elsewhere, so that nothing opens
    await page.mouse.up();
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

test('words have three letters until the switch adds longer ones, and that is remembered', async ({ page, site }) => {
  await page.goto(site);
  const longer = page.getByRole('switch', { name: '4-letter words' });
  const rounds = async n => { const words = []; for (let i = 0; i < n; i++) { await start(page).press('Enter'); words.push(...await round(page)); await press(page, 'Home'); } return words; };
  await expect(longer).toHaveAttribute('aria-checked', 'false');
  expect((await rounds(4)).filter(w => w.length !== 3)).toEqual([]);
  await longer.press('Enter');
  await page.reload();
  await expect(longer).toHaveAttribute('aria-checked', 'true');
  const mixed = await rounds(8); // 48 of 221 words: missing either kind by chance is next to impossible
  expect(mixed.some(w => w.length === 4) && mixed.some(w => w.length === 3)).toBe(true);
  await longer.press('Enter');
  expect((await rounds(2)).filter(w => w.length !== 3)).toEqual([]);
});

test('the switches stay whole in a narrow window beside another app', async ({ page, site }) => {
  for (const width of [320, 375, 507]) {
    await page.setViewportSize({ width, height: 820 });
    await page.goto(site);
    const wrong = await page.locator('.switch').evaluateAll(all => all.flatMap(one => {
      const box = one.getBoundingClientRect();
      const parts = [...one.children].map(part => part.getBoundingClientRect()).filter(part => part.width);
      const bad = box.left < 0 || box.right > innerWidth || one.scrollWidth > one.clientWidth
        || parts.some((p, i) => p.left < box.left || p.right > box.right || p.top < box.top || p.bottom > box.bottom || (i && p.left < parts[i - 1].right));
      return bad ? [one.textContent] : [];
    }));
    expect(wrong, `${width} wide`).toEqual([]);
    const { y, height } = await page.getByRole('button', { name: 'Math' }).boundingBox();
    expect(y + height, `${width} wide`).toBeLessThanOrEqual((await page.locator('.saving').boundingBox()).y);
    expect((await page.locator('.friend').first().boundingBox()).y).toBeGreaterThanOrEqual(0);
  }
});

test('the picture switch hides pictures, and is remembered', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await expect(page.locator('.picture')).toBeVisible();
  await press(page, 'Home');
  const pictures = page.getByRole('switch', { name: 'Pictures' });
  await expect(page.getByRole('switch')).toHaveCount(2);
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
