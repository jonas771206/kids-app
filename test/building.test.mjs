import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuilding, mixed } from '../src/building.js';

// Opens a word to build. Unless told otherwise, the question has been said and is not in the log.
async function building(t, { letters = ['c', 'u', 'p'], tiles = ['u', 'p', 'c'], asked = true, ...options } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const log = [];
  const say = line => async (...args) => { log.push([line, ...args].join(' ')); return true; };
  const rules = createBuilding({
    letters, tiles, ask: say('ask'), sayLetter: say('letter'), sayWord: say('word'), sayWhole: say('whole'),
    place: (tile, at) => log.push(`place ${tile} at ${at}`), glow: at => log.push(`glow ${at}`), ...options,
  });
  const start = rules.start();
  if (asked) { await start; log.length = 0; }
  return { rules, log };
}

test('the first place is marked while the question is said', async t => {
  const { log } = await building(t, { asked: false });
  assert.deepEqual(log, ['glow 0', 'ask']);
});

test('letters in order build the word, then it is said, and only then does "next" glow', async t => {
  const { rules, log } = await building(t);
  await rules.touch(2); await rules.touch(0); await rules.touch(1);
  assert.deepEqual(log, ['place 2 at 0', 'glow 1', 'letter 2', 'place 0 at 1', 'glow 2', 'letter 0', 'place 1 at 2', 'glow null', 'letter 1', 'whole', 'glow next']);
});

test('a letter that does not come next says its sound and stays, then the word is said again', async t => {
  const { rules, log } = await building(t);
  await rules.touch(1);
  assert.deepEqual(log, ['letter 1', 'word']);
  await rules.touch(2);
  assert.equal(log[2], 'place 2 at 0');
});

test('either of two equal letters fits, and a used one does nothing', async t => {
  const { rules, log } = await building(t, { letters: ['m', 'o', 'm'], tiles: ['o', 'm', 'm'] });
  await rules.touch(2); await rules.touch(2); await rules.touch(0); await rules.touch(1);
  assert.deepEqual(log.filter(l => l.startsWith('place')), ['place 2 at 0', 'place 0 at 1', 'place 1 at 2']);
  assert.ok(!log.includes('word'));
});

test('nothing can be tapped while the voice is speaking', async t => {
  let done;
  const { rules, log } = await building(t, { asked: false, ask: () => new Promise(r => { done = r; }) });
  rules.touch(2); rules.hear();
  assert.deepEqual(log, ['glow 0']);
  done(true);
  await new Promise(setImmediate);
  await rules.touch(2);
  assert.ok(log.includes('place 2 at 0'));
});

test('a letter that is cut off is not followed by the word', async t => {
  const { rules, log } = await building(t, { sayLetter: async () => false });
  await rules.touch(1);
  assert.deepEqual(log, []);
});

test('8 quiet seconds repeat the question once, and not after the word is built', async t => {
  const { rules, log } = await building(t);
  t.mock.timers.tick(7000); rules.touched(); t.mock.timers.tick(7999);
  assert.deepEqual(log, []);
  t.mock.timers.tick(1); await new Promise(setImmediate);
  rules.touched(); t.mock.timers.tick(60000);
  assert.deepEqual(log, ['ask']);
  for (const i of [2, 0, 1]) await rules.touch(i);
  log.length = 0;
  rules.touched(); t.mock.timers.tick(60000);
  assert.deepEqual(log, []);
});

test('leaving stops the reminder, the taps and the glow', async t => {
  const { rules, log } = await building(t);
  rules.stop(); rules.touched(); t.mock.timers.tick(60000);
  await rules.touch(2); await rules.hear();
  assert.deepEqual(log, []);
});

test('the loose letters are the letters of the word, and never in the right order', () => {
  for (const word of ['cup', 'mom', 'dad', 'plum']) for (let i = 0; i < 200; i++) {
    const tiles = mixed([...word].map(text => ({ text, sound: text }))).map(t => t.text);
    assert.deepEqual([...tiles].sort(), [...word].sort());
    assert.notEqual(tiles.join(''), word);
  }
});
