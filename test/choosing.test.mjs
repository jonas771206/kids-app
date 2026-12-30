import test from 'node:test';
import assert from 'node:assert/strict';
import { createChoosing } from '../src/choosing.js';

// Opens a puzzle. Unless told otherwise, the question has been said and is not in the log.
async function choosing(t, { asked = true, ...options } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const log = [];
  const rules = createChoosing({
    right: 1,
    ask: async () => { log.push('ask'); },
    help: async () => { log.push('help'); },
    onRight: () => log.push('right'),
    ...options,
  });
  rules.start();
  if (asked) { await new Promise(setImmediate); log.length = 0; }
  return { log, rules, later: async ms => { await new Promise(setImmediate); t.mock.timers.tick(ms); } };
}

test('a wrong pick gets help, and then the child can try again', async t => {
  const { log, rules } = await choosing(t);
  await rules.touch(0);
  await rules.touch(1);
  assert.deepEqual(log, ['help', 'right']);
});

test('nothing can be picked while the help is still being said', async t => {
  let finish;
  const { log, rules } = await choosing(t, { help: () => new Promise(done => { finish = done; }) });
  rules.touch(0);
  rules.touch(1); // too soon
  assert.deepEqual(log, []);
  finish();
  await new Promise(setImmediate);
  rules.touch(1);
  assert.deepEqual(log, ['right']);
});

test('after the right pick nothing changes any more', async t => {
  const { log, rules, later } = await choosing(t);
  await rules.touch(1);
  await rules.touch(0);
  await rules.touch(1);
  await later(20000);
  assert.deepEqual(log, ['right']);
});

test('nothing can be picked before the question has been said', async t => {
  let finish;
  const { log, rules } = await choosing(t, { ask: () => new Promise(done => { finish = done; }) });
  rules.touch(1); // too soon
  rules.hear(() => log.push('heard'));
  assert.deepEqual(log, []);
  finish();
  await new Promise(setImmediate);
  rules.hear(() => log.push('heard'));
  rules.touch(1);
  assert.deepEqual(log, ['heard', 'right']);
});

test('asks on every puzzle, and once more after 8 quiet seconds', async t => {
  const { log, rules, later } = await choosing(t, { asked: false });
  assert.deepEqual(log, ['ask']);
  await later(7000);
  rules.touched();
  await later(7000);
  assert.deepEqual(log, ['ask']);
  await later(1000);
  await later(20000);
  assert.deepEqual(log, ['ask', 'ask']);
});

test('nothing can be picked while the reminder is being said', async t => {
  const finish = [];
  const { log, rules, later } = await choosing(t, { asked: false, ask: () => new Promise(done => finish.push(done)) });
  finish[0]();
  await later(8000);
  assert.equal(finish.length, 2);
  rules.touch(0); // too soon
  rules.touch(1);
  rules.hear(() => log.push('heard'));
  assert.deepEqual(log, []);
  finish[1]();
  await new Promise(setImmediate);
  rules.touch(1);
  assert.deepEqual(log, ['right']);
});

test('no reminder during the help, and none after leaving', async t => {
  let finish;
  const { log, rules, later } = await choosing(t, { help: () => new Promise(done => { finish = done; }) });
  rules.touch(0);
  rules.touched();
  await later(9000);
  assert.deepEqual(log, []);
  rules.stop();
  finish();
  await later(20000);
  rules.touch(1);
  assert.deepEqual(log, []);
});
