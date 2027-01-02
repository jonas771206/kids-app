// What a child has to see to know what to do next: enough contrast, measured as the eye does it (WCAG).
import { test, expect, openWord, press, tapLetters } from './app.mjs';

// The contrast of a node's color, with its opacity, against the nearest plain color behind it.
const contrast = (locator, property = 'color') => locator.evaluate((node, property) => {
  const rgba = css => { const [r, g, b, a = 1] = css.match(/[\d.]+/g).map(Number); return [r, g, b, a]; };
  const light = rgb => { const [r, g, b] = rgb.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  let behind = node.parentElement;
  while (behind && rgba(getComputedStyle(behind).backgroundColor)[3] < 1) behind = behind.parentElement;
  const back = rgba(getComputedStyle(behind ?? document.body).backgroundColor).slice(0, 3);
  const style = getComputedStyle(node);
  const front = rgba(style[property]);
  const alpha = front[3] * style.opacity;
  const [high, low] = [light(back.map((v, i) => front[i] * alpha + v * (1 - alpha))), light(back)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}, property);

test('without pictures, the red of a letter stands out on each of the six page colors', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // colors change at once
  await page.addInitScript(() => localStorage.setItem('settings', '{"pictures":false}'));
  await openWord(page, site, 'red');
  const grounds = new Set();
  for (let i = 0; i < 6; i++) {
    const letter = page.locator('.letter').first();
    await letter.evaluate(n => n.classList.add('reached')); // as when the slider has passed it
    grounds.add(await page.locator('.page').evaluate(n => getComputedStyle(n).backgroundColor));
    expect(await contrast(letter)).toBeGreaterThan(3);
    await press(page, 'Next word');
  }
  expect(grounds.size).toBe(6);
});

for (const pictures of [true, false]) test(`the path of the slider shows once it can be used, ${pictures ? 'with' : 'without'} pictures`, async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(s => localStorage.setItem('settings', s), JSON.stringify({ pictures }));
  await openWord(page, site, 'bed'); // the first word has a spoken instruction, which would mix with the letters
  const path = page.locator('.arrow > i:not(.fill)');
  expect(await contrast(path, 'backgroundColor')).toBeLessThan(2); // still locked
  await tapLetters(page);
  expect(await contrast(path, 'backgroundColor')).toBeGreaterThan(3);
});
