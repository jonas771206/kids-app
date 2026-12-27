import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createPractice } from '../src/practice.js';

let log;
const make = options => createPractice({
  say: line => log.push(`say ${line}`),
  glow: target => log.push(`glow ${target}`),
  reveal: () => log.push('reveal'),
  ...options,
});
test.beforeEach(() => { log = []; mock.timers.enable({ apis: ['setTimeout'] }); });
test.afterEach(() => mock.timers.reset());

test('first word, start to finish', () => {
  const p = make({ count: 3, firstWord: true });
  p.start(); p.letter(0); p.letter(1); p.letter(2); p.slideComplete();
  assert.deepEqual(log, ['glow dot0', 'say tap', 'glow dot1', 'glow dot2', 'glow arrow', 'say slide', 'reveal', 'glow next']);
});

test('later words are not announced', () => {
  const p = make({ count: 3, firstWord: false });
  p.start(); p.letter(0); p.letter(1); p.letter(2); p.slideComplete();
  assert.deepEqual(log, ['glow dot0', 'glow dot1', 'glow dot2', 'glow arrow', 'reveal', 'glow next']);
});

test('another letter does not move the glow, but it counts', () => {
  const p = make({ count: 3, firstWord: true });
  p.start(); p.letter(2);
  assert.deepEqual(log, ['glow dot0', 'say tap']);
  p.letter(0); p.letter(1); // all three tapped, so the arrow is unlocked
  assert.deepEqual(log.slice(2), ['glow dot1', 'glow arrow', 'say slide']);
});

test('sliding early does not advance', () => {
  const p = make({ count: 3, firstWord: true });
  p.start(); p.letter(0); p.slideComplete();
  assert.ok(!log.includes('reveal'));
});

test('8 quiet seconds repeat the step once', () => {
  const p = make({ count: 3, firstWord: true });
  p.start();
  mock.timers.tick(7999);
  assert.equal(log.filter(l => l === 'say tap').length, 1);
  mock.timers.tick(1);
  assert.equal(log.filter(l => l === 'say tap').length, 2);
  p.touched();
  mock.timers.tick(60000);
  assert.equal(log.filter(l => l === 'say tap').length, 2);
});

test('the next step can be repeated too, also on later words', () => {
  const p = make({ count: 1, firstWord: false });
  p.start(); mock.timers.tick(8000); p.letter(0); mock.timers.tick(60000);
  assert.deepEqual(log, ['glow dot0', 'say tap', 'glow arrow', 'say slide']);
});

test('a touch restarts the 8 seconds', () => {
  const p = make({ count: 3, firstWord: false });
  p.start(); mock.timers.tick(7000); p.touched(); mock.timers.tick(7000);
  assert.deepEqual(log, ['glow dot0']);
  mock.timers.tick(1000);
  assert.deepEqual(log, ['glow dot0', 'say tap']);
});

test('nothing is repeated once the word is built', () => {
  const p = make({ count: 1, firstWord: false });
  p.start(); p.letter(0); p.slideComplete(); p.touched(); p.letter(0); p.slideComplete(); mock.timers.tick(60000);
  assert.deepEqual(log, ['glow dot0', 'glow arrow', 'reveal', 'glow next']);
});

test('stop cancels the reminder', () => {
  const p = make({ count: 3, firstWord: false });
  p.start(); p.stop(); p.touched(); mock.timers.tick(60000);
  assert.deepEqual(log, ['glow dot0']);
});
