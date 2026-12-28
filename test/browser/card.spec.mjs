import { canFreeze, test, expect, heard, expectHeard, openWord, tapLetters, arrow, arrive, press, withoutPicture } from './app.mjs';

test('each letter and each dot says that letter', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  for (const l of ['b', 'u', 'g']) {
    const letter = page.locator('.letter', { hasText: l });
    const box = await letter.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.4);
    await expectHeard(page, `letters/${l}.mp3`);
    await heard(page);
    const dot = await letter.locator('.dot').boundingBox();
    await page.mouse.click(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await expectHeard(page, `letters/${l}.mp3`);
    await heard(page);
  }
});

const slideTo = async (page, n) => {
  const { x, y } = await arrow(page);
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x[n], y);
  if (await page.getByRole('slider').getAttribute('aria-disabled') === 'false') await arrive(page, n);
  await page.mouse.up();
};

test('the arrow stays locked until every letter has been tapped, in any order', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  const slider = page.getByRole('slider');
  const letters = page.locator('.letter');
  for (const i of [null, 2, 0, 0]) { // tapping one letter twice does not count for another
    if (i !== null) { await letters.nth(i).click(); await expect.poll(() => heard(page)).toMatch(/^letters/); }
    await expect(slider).toHaveAttribute('aria-disabled', 'true');
    await slideTo(page, 3);
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
    expect(await heard(page)).toBe('');
    await expect(page.locator('.letter.reached')).toHaveCount(0);
  }
  await expect(page.locator('.letter.tapped')).toHaveCount(2);
  await letters.nth(1).click();
  await expect(slider).toHaveAttribute('aria-disabled', 'false');
  await expect.poll(() => heard(page)).toMatch(/^letters/);
  await slideTo(page, 3);
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 letters/g.mp3 words/bug.mp3');
});

test('the arrow locks again each time a word is opened', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  await expect(page.getByRole('slider')).toHaveAttribute('aria-disabled', 'false');
  await press(page, 'Next word');
  await expect(page.getByRole('slider')).toHaveAttribute('aria-disabled', 'true');
  await press(page, 'Word before');
  await expect(page.locator('.word')).toHaveAttribute('data-word', 'bug');
  await expect(page.getByRole('slider')).toHaveAttribute('aria-disabled', 'true');
});

test('turning the iPad keeps the letters already tapped', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await expect(page.getByRole('slider')).toHaveAttribute('aria-disabled', 'false');
  await slideTo(page, 3);
  await expect.poll(() => heard(page)).toContain('words/bug.mp3');
});

test('sliding to "u" says b, u, then "bu"', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  const { x, y } = await arrow(page);
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x[1], y, { steps: 5 });
  await expectHeard(page, 'letters/b.mp3');
  await page.mouse.move(x[2], y, { steps: 5 });
  await expect(page.locator('.letter.reached')).toHaveCount(2);
  await page.mouse.up();
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 stops/bu.mp3');
});

test('sliding to the end says the whole word', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  const { x, y } = await arrow(page);
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x[3], y);
  await arrive(page, 3);
  await page.mouse.up();
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 letters/g.mp3 words/bug.mp3');
});

test('a word without a picture shows no picture area', async ({ page, site }) => {
  await withoutPicture(page, 'red');
  await openWord(page, site, 'red');
  await expect(page.locator('.picture')).toHaveCount(0);
  await expect(page.locator('.word')).toBeVisible();
});

test('the app still opens when saved settings are damaged', async ({ page, site }) => {
  await page.addInitScript(() => localStorage.setItem('settings', '{oops'));
  await openWord(page, site, 'bug');
  await expect(page.locator('.picture')).toBeVisible();
});

test('back is off on the first word', async ({ page, site }) => {
  await openWord(page, site, 'red');
  await expect(page.getByRole('button', { name: 'Word before' })).toBeDisabled();
  await press(page, 'Next word');
  await expect(page.getByRole('button', { name: 'Word before' })).toBeEnabled();
});

test('leaving a word stops a part that is waiting to be said', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  // Lets go and leaves inside the page, the moment the last letter is reached. From out here, a slow machine takes
  // longer than the half second before the word is said.
  await page.evaluate(() => {
    const arrow = document.querySelector('.arrow');
    let finger;
    arrow.addEventListener('pointerdown', e => { finger = e.pointerId; });
    new MutationObserver((_, watching) => {
      if (document.querySelectorAll('.letter.reached').length < 3) return;
      watching.disconnect();
      arrow.dispatchEvent(new PointerEvent('pointerup', { pointerId: finger, bubbles: true }));
      document.querySelector('[aria-label=Home]').click();
    }).observe(document.querySelector('.word'), { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  const { x, y } = await arrow(page);
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x[3], y);
  await expect(page.locator('.home')).toBeVisible();
  await page.mouse.up();
  await page.waitForTimeout(1200);
  expect(await heard(page)).not.toContain('words/bug.mp3');
});

// Fingers are acted out with pointer events, which every browser accepts the same way.
const finger = (page, type, id, x, y) => page.evaluate(([type, id, x, y]) => {
  const at = type === 'pointerdown' ? document.elementFromPoint(x, y) : document.querySelector('.arrow');
  at.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }));
}, [type, id, x, y]);

test('a second finger or a palm does not disturb the slide', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  const { x, y } = await arrow(page);
  await finger(page, 'pointerdown', 11, x[0], y);
  await finger(page, 'pointermove', 11, x[2], y);
  await arrive(page, 2);
  await finger(page, 'pointerdown', 12, x[3], y);
  await finger(page, 'pointermove', 12, x[3], y);
  await finger(page, 'pointerup', 12, x[3], y);
  const letter = await page.locator('.letter').first().boundingBox();
  await finger(page, 'pointerdown', 13, letter.x + 20, letter.y + 40);
  await expect(page.locator('.letter.reached')).toHaveCount(2);
  await finger(page, 'pointerup', 11, x[2], y);
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 stops/bu.mp3');
});

test('a slide the iPad interrupts still ends, and the next one works', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  const { x, y } = await arrow(page);
  await finger(page, 'pointerdown', 11, x[0], y);
  await finger(page, 'pointermove', 11, x[2], y);
  await arrive(page, 2);
  await finger(page, 'pointercancel', 11, x[2], y);
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 stops/bu.mp3');
  await heard(page);
  await finger(page, 'pointerdown', 14, x[0], y);
  await finger(page, 'pointermove', 14, x[3], y);
  await arrive(page, 3);
  await finger(page, 'pointerup', 14, x[3], y);
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 letters/g.mp3 words/bug.mp3');
});

test('sound comes back after the iPad pauses it', async ({ page, site }) => {
  await page.addInitScript(() => {
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor() { super(); window.testAudio = this; } };
  });
  await openWord(page, site, 'bug');
  await page.evaluate(() => window.testAudio.suspend());
  await page.locator('.letter').first().click();
  await expect.poll(() => page.evaluate(() => window.testAudio.state)).toBe('running');
  await expectHeard(page, 'letters/b.mp3');
});

test('the arrow works from a keyboard', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  await page.getByRole('slider').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 stops/bu.mp3');
});

for (const word of ['bug', 'red']) {
  test(`on "${word}", every button is big enough, on screen and clear of the others`, async ({ page, site }) => {
    await withoutPicture(page, 'red'); // so both layouts are checked
    await openWord(page, site, word);
    const { width, height } = page.viewportSize();
    const boxes = [];
    for (const b of await page.locator('button, .arrow').all()) boxes.push({ name: await b.getAttribute('aria-label'), ...await b.boundingBox() });
    for (const b of boxes) {
      expect(b.width, b.name).toBeGreaterThanOrEqual(60);
      expect(b.height, b.name).toBeGreaterThanOrEqual(60);
      expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height, `${b.name} on screen`).toBe(true);
    }
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
      const overlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1;
      expect(overlap, `${a.name} over ${b.name}`).toBe(false);
    }
  });
}

test('the whole picture is visible', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  const panel = await page.locator('.picture').boundingBox();
  const image = await page.locator('.picture img').boundingBox();
  expect(image.y).toBeGreaterThanOrEqual(panel.y);
  expect(image.y + image.height).toBeLessThanOrEqual(panel.y + panel.height);
  expect(image.x).toBeGreaterThanOrEqual(panel.x);
  expect(image.x + image.width).toBeLessThanOrEqual(panel.x + panel.width);
});

test('the first touch after a lock can be a slide, even if the sound is frozen', async ({ page, site }) => {
  await canFreeze(page);
  await openWord(page, site, 'bug');
  await tapLetters(page);
  await page.evaluate(() => { window.testAudio.frozen = true; document.dispatchEvent(new Event('visibilitychange')); });
  const { x, y } = await arrow(page);
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x[3], y);
  await arrive(page, 3);
  await page.mouse.up();
  await expect.poll(() => heard(page)).toContain('words/bug.mp3');
  expect(await page.evaluate(() => window.testAudio.frozen)).toBeUndefined();
});

test('a finger that rushes ahead does not hurry the arrow, and every letter is heard', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  const { x, y } = await arrow(page);
  // Notes the screen refresh in which each letter was reached, and the one before it. The arrow moves by that clock,
  // so a slow test machine does not matter.
  await page.evaluate(() => {
    window.times = [];
    let before = 0, now = 0;
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = act => real(time => { if (time > now) { before = now; now = time; } act(time); });
    new MutationObserver(() => {
      const n = document.querySelectorAll('.letter.reached').length;
      if (n > window.times.length) window.times.push({ before, now });
    }).observe(document.querySelector('.word'), { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x[3], y);
  await arrive(page, 3);
  await page.mouse.up();
  const [b, u, g] = await page.evaluate(() => window.times);
  for (const [from, to] of [[b, u], [u, g]]) {
    // The arrow passed the letter somewhere between the two refreshes. Clocks may round by a millisecond.
    expect(to.now - from.before).toBeGreaterThan(298);
    expect(to.now - from.now).toBeLessThan(600);
  }
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 letters/g.mp3 words/bug.mp3'); // no "bu" on the way
});

test('letting go early stops the arrow there, and only that part is said', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  const { x, y } = await arrow(page);
  // Lifts, in the page, the moment "u" is reached, so that a slow test machine does not matter.
  await page.evaluate(([from, to, y]) => {
    const arrow = document.querySelector('.arrow');
    const send = (type, x) => arrow.dispatchEvent(new PointerEvent(type, { pointerId: 22, pointerType: 'touch', button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    const watch = new MutationObserver(() => {
      if (document.querySelectorAll('.letter.reached').length === 2) { watch.disconnect(); send('pointerup', to); }
    });
    watch.observe(document.querySelector('.word'), { subtree: true, attributes: true, attributeFilter: ['class'] });
    send('pointerdown', from);
    send('pointermove', to);
  }, [x[0], x[3], y]);
  await arrive(page, 2);
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 stops/bu.mp3');
  await page.waitForTimeout(900);
  await arrive(page, 2);
  expect(await heard(page)).not.toContain('letters/g.mp3');
});

test('a new slide from the start begins at the start, however quickly the finger moves on', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  await slideTo(page, 2);
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 stops/bu.mp3');
  await heard(page);
  const { x, y } = await arrow(page);
  await page.evaluate(([from, to, y]) => { // both within one screen refresh
    for (const [type, x] of [['pointerdown', from], ['pointermove', to]]) {
      document.querySelector('.arrow').dispatchEvent(new PointerEvent(type, { pointerId: 21, pointerType: 'touch', button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    }
  }, [x[0], x[3], y]);
  await arrive(page, 3);
  await finger(page, 'pointerup', 21, x[3], y);
  await expectHeard(page, 'letters/b.mp3 letters/u.mp3 letters/g.mp3 words/bug.mp3');
});

test('sliding back is not slowed down', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  await tapLetters(page);
  const { x, y } = await arrow(page);
  await page.mouse.move(x[0], y);
  await page.mouse.down();
  await page.mouse.move(x[3], y);
  await arrive(page, 3);
  await page.mouse.move(x[1], y);
  await expect(page.locator('.letter.reached')).toHaveCount(1, { timeout: 300 });
  await page.mouse.up();
});

test('holding a letter for a long time says it once', async ({ page, site }) => {
  await openWord(page, site, 'bug');
  const box = await page.locator('.letter').first().boundingBox();
  await page.mouse.move(box.x + 30, box.y + 60);
  await page.mouse.down();
  await page.waitForTimeout(1700);
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(await heard(page)).toBe('letters/b.mp3');
});

test('two fingers cannot zoom the page', async ({ page, site, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can act out a real pinch');
  await openWord(page, site, 'bug');
  const devtools = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize();
  await devtools.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  const touch = (type, d) => devtools.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: width / 2 - d, y: height / 2, id: 1 }, { x: width / 2 + d, y: height / 2, id: 2 }] : [] });
  await touch('touchStart', 40);
  for (let d = 60; d <= 240; d += 20) await touch('touchMove', d);
  await touch('touchEnd');
  expect(await page.evaluate(() => visualViewport.scale)).toBe(1);
});

