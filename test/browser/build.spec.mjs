import { test, expect, expectPictures, canFreeze, heard, expectHeard, inOrder, press } from './app.mjs';

const ASK = word => `voice/build.mp3 words/${word}.mp3`;
const played = page => page.evaluate(() => (document.body.dataset.played ?? '').trim());
const tile = (page, letter) => page.locator('.tile:enabled', { hasText: letter }).first();
const places = page => page.locator('.place-for');
const glowing = page => page.locator('.glow');

// Opens the first word, "red", and waits until the question is over. Its letters lie as "e d r".
async function open(page, site, { settings = {} } = {}) {
  await page.addInitScript(s => localStorage.setItem('settings', s), JSON.stringify(settings));
  await inOrder(page);
  await page.goto(site);
  await page.getByRole('button', { name: 'Build words' }).click();
  await expectHeard(page, ASK('red'));
  await page.waitForTimeout(1200); // "red" is over
  await heard(page);
}
// A tap does nothing while something is being said, so this taps until it counts.
const put = (page, letter, at) => expect(async () => {
  if (await places(page).nth(at).textContent() === letter) return; // a slow machine showed the last tap late
  await tile(page, letter).click({ timeout: 200 });
  await expect(places(page).nth(at)).toHaveText(letter, { timeout: 50 });
}).toPass({ intervals: [100] });
const next = async page => { await heard(page); await press(page, 'Next word'); };

test('says the task and the word, and the letters put in order build it', async ({ page, site }) => {
  await open(page, site);
  await expect(page.locator('.tile')).toHaveText(['e', 'd', 'r']);
  // What glows is what can be touched: the loose letters. The place to fill is only marked.
  for (const at of [0, 1]) {
    await expect(glowing(page)).toHaveCount(1);
    await expect(page.locator('.tiles')).toHaveClass(/glow/);
    await expect(page.locator('.to-fill')).toHaveCount(1);
    await expect(places(page).nth(at)).toHaveClass(/to-fill/);
    if (!at) await put(page, 'r', 0);
  }
  await put(page, 'e', 1);
  await put(page, 'd', 2);
  await expect(page.locator('button.glow')).toHaveAttribute('aria-label', 'Next word', { timeout: 10000 });
  await expect(glowing(page)).toHaveCount(1);
  expect(await heard(page)).toBe('letters/r.mp3 letters/e.mp3 letters/d.mp3 letters/r.mp3 letters/e.mp3 letters/d.mp3 words/red.mp3');
});

test('a letter that does not come next says its sound and stays, and the word is said again', async ({ page, site }) => {
  await open(page, site);
  await tile(page, 'd').click();
  await expectHeard(page, 'letters/d.mp3 words/red.mp3');
  await expect(places(page)).toHaveText(['', '', '']);
  await expect(page.locator('.tile:enabled')).toHaveCount(3);
  await put(page, 'r', 0);
});

test('quick taps do not hurry the sounds', async ({ page, site }) => {
  await open(page, site);
  // Inside the page, so that a slow machine cannot be late.
  await page.evaluate(() => { for (const letter of ['r', 'e', 'd']) [...document.querySelectorAll('.tile')].find(t => t.textContent === letter).click(); });
  await expect(places(page)).toHaveText(['r', '', '']);
  await page.waitForTimeout(700);
  expect(await heard(page)).toBe('letters/r.mp3');
});

test('a touch on the picture says the word again, also before it is built', async ({ page, site }) => {
  await open(page, site);
  await page.getByRole('button', { name: 'Hear the word' }).click();
  await expectHeard(page, 'words/red.mp3');
});

test('without pictures, a button says the word again', async ({ page, site }) => {
  await open(page, site, { settings: { pictures: false } });
  await expect(page.locator('.picture')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hear the word' }).click();
  await expectHeard(page, 'words/red.mp3');
});

test('a second tap on the start button puts no letter in', async ({ page, site }) => {
  await inOrder(page);
  await page.goto(site);
  await expect(page.locator('.build-start')).toBeVisible();
  await page.evaluate(() => { document.querySelector('.build-start').click(); for (const t of document.querySelectorAll('.tile')) t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
  await page.waitForTimeout(300);
  await expect(places(page)).toHaveText(['', '', '']);
});

test('leaving while the word is said says nothing more', async ({ page, site }) => {
  await open(page, site);
  for (const [at, letter] of ['r', 'e', 'd'].entries()) await put(page, letter, at);
  await heard(page);
  await press(page, 'Home');
  await page.waitForTimeout(1500);
  expect(await played(page)).toBe('');
});

test('the word goes on after the iPad was locked in the middle of a sound', async ({ page, site }) => {
  await canFreeze(page);
  await open(page, site);
  await page.evaluate(() => { window.testAudio.frozen = true; });
  await tile(page, 'r').click();
  await expect(places(page).nth(0)).toHaveText('r');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await put(page, 'e', 1);
});

test('turning the iPad keeps the letters already put in', async ({ page, site }) => {
  await open(page, site);
  await put(page, 'r', 0);
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await expect(places(page)).toHaveText(['r', '', '']);
  await put(page, 'e', 1);
});

test('six words, then their ending, and six others', async ({ page, site }) => {
  await open(page, site);
  const words = [];
  while (await page.locator('.build').count()) {
    const word = await page.locator('.build').getAttribute('data-build');
    words.push(word);
    const tiles = (await page.locator('.tile').allTextContents()).join('');
    expect(tiles).not.toBe(word);
    expect([...tiles].sort().join('')).toBe([...word].sort().join(''));
    await next(page);
    if (words.length < 6) await expectHeard(page, ASK(await page.locator('.build').getAttribute('data-build'))); // every page says its task
  }
  expect(words).toEqual(['red', 'bed', 'bug', 'hug', 'dug', 'tug']);
  await expect(page.locator('.prize')).toHaveCount(6);
  await expectPictures(page);
  await press(page, 'More words');
  await expect(page.locator('.build')).toHaveAttribute('data-build', 'sad');
});

for (const pictures of [true, false]) test(`everything to touch is large, on screen and clear of the rest, ${pictures ? 'with' : 'without'} pictures`, async ({ page, site }) => {
  // Only four-letter words, the widest.
  await page.route('**/words.json', async route => {
    const list = await (await route.fetch()).json();
    await route.fulfill({ json: { ...list, words: list.words.filter(w => ['jump', 'swim', 'mask', 'plum', 'milk', 'tent'].includes(w.word)) } });
  });
  const size = page.viewportSize();
  await page.addInitScript(s => localStorage.setItem('settings', s), JSON.stringify({ pictures, fourLetters: true }));
  await page.goto(site);
  await press(page, 'Build words');
  await expectPictures(page).catch(e => { if (pictures) throw e; }); // without pictures there are none to arrive
  for (const at of [size, size.width > size.height ? { width: 1024, height: 748 } : { width: 744, height: 1089 }]) {
    await page.setViewportSize(at);
    const boxes = await Promise.all((await page.locator('.build button:not(.picture), .place-for').all()).map(b => b.boundingBox()));
    expect(boxes.length).toBe(pictures ? 11 : 12);
    const tray = await page.locator('.tiles').boundingBox(); // its glow reaches 19 px further
    const room = await page.locator(pictures ? '.page' : '.bench').boundingBox();
    expect(tray.x - 19 >= room.x && tray.x + tray.width + 19 <= room.x + room.width, 'the glow fits').toBe(true);
    for (const [i, a] of boxes.entries()) {
      expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(60);
      expect(a.x >= 0 && a.y >= 0 && a.x + a.width <= at.width && a.y + a.height <= at.height).toBe(true);
      for (const b of boxes.slice(i + 1)) expect(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1).toBe(false);
    }
  }
});
