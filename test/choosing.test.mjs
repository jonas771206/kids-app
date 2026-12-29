import test from 'node:test';
import assert from 'node:assert/strict';
import { createChoosing } from '../src/choosing.js';

function choosing(t, options) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const log = [];
  const rules = createChoosing({
    right: 1, first: false,
    ask: () => log.push('ask'),
    help: async () => { log.push('help'); },
    onRight: () => log.push('right'),
    ...options,
  });
  rules.start();
  return { log, rules, later: async ms => { await new Promise(setImmediate); t.mock.timers.tick(ms); } };
}

test('a wrong pick gets help, and then the child can try again', async t => {
  const { log, rules } = choosing(t);
  await rules.touch(0);
  await rules.touch(1);
  assert.deepEqual(log, ['help', 'right']);
});

test('nothing can be picked while the help is still being said', async t => {
  let finish;
  const { log, rules } = choosing(t, { help: () => new Promise(done => { finish = done; }) });
  rules.touch(0);
  rules.touch(1); // too soon
  assert.deepEqual(log, []);
  finish();
  await new Promise(setImmediate);
  rules.touch(1);
  assert.deepEqual(log, ['right']);
});

test('after the right pick nothing changes any more', async t => {
  const { log, rules, later } = choosing(t);
  await rules.touch(1);
  await rules.touch(0);
  await rules.touch(1);
  await later(20000);
  assert.deepEqual(log, ['right']);
});

test('asks on the first puzzle, and once more after 8 quiet seconds', async t => {
  const { log, rules, later } = choosing(t, { first: true });
  assert.deepEqual(log, ['ask']);
  await later(7000);
  rules.touched();
  await later(7000);
  assert.deepEqual(log, ['ask']);
  await later(1000);
  await later(20000);
  assert.deepEqual(log, ['ask', 'ask']);
});

test('no reminder during the help, and none after leaving', async t => {
  let finish;
  const { log, rules, later } = choosing(t, { help: () => new Promise(done => { finish = done; }) });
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
