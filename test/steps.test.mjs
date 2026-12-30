import test from 'node:test';
import assert from 'node:assert/strict';
import { createSteps } from '../src/steps.js';

// Things 0 and 1 first, then 2: like 2 + 1.
const ADD = [{ may: i => i < 2, need: 2, line: 'count' }, { may: i => i >= 2, need: 1, line: 'count' }];
function steps(t, options) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const log = [];
  const rules = createSteps({
    steps: ADD, first: false,
    sayNumber: async n => { log.push(`say ${n}`); },
    sayLine: async line => { log.push(line); },
    onCount: (i, n, step) => log.push(`${i} is ${n} in ${step}`),
    onStep: step => log.push(`step ${step}`),
    onDone: () => log.push('done'),
    ...options,
  });
  rules.start();
  return { log, rules, later: async ms => { await new Promise(setImmediate); t.mock.timers.tick(ms); await new Promise(setImmediate); } };
}

test('each step counts from one, only its own things, each of them once', async t => {
  const { log, rules } = steps(t);
  for (const i of [2, 1, 1, 0, 0, 2, 2]) await rules.touch(i);
  assert.deepEqual(log, ['step 0', '1 is 1 in 0', 'say 1', '0 is 2 in 0', 'say 2', 'step 1', '2 is 1 in 1', 'say 1', 'done']);
});

test('what was taken in one step cannot be counted in the next', async t => {
  const { log, rules } = steps(t, { steps: [{ may: () => true, need: 1 }, { may: () => true, need: 2, line: 'left', always: true }] });
  for (const i of [1, 1, 0, 2]) await rules.touch(i);
  assert.deepEqual(log, ['step 0', '1 is 1 in 0', 'say 1', 'step 1', 'left', '0 is 1 in 1', 'say 1', '2 is 2 in 1', 'say 2', 'done']);
});

test('a touch does nothing while a number is still being said', async t => {
  let finish;
  const { log, rules } = steps(t, { sayNumber: () => new Promise(done => { finish = done; }) });
  rules.touch(0);
  rules.touch(1); // too soon
  assert.deepEqual(log, ['step 0', '0 is 1 in 0']);
  finish();
  await new Promise(setImmediate);
  rules.touch(1);
  assert.equal(log.at(-1), '1 is 2 in 0');
});

test('says what to do on the first puzzle, and once more after 8 quiet seconds', async t => {
  const { log, rules, later } = steps(t, { first: true });
  await later(8000);
  await later(20000);
  assert.deepEqual(log, ['step 0', 'count', 'count']);
  log.length = 0;
  await rules.touch(0);
  await later(8000);
  assert.deepEqual(log, ['0 is 1 in 0', 'say 1', 'count']);
});

test('leaving stops everything', async t => {
  let finish;
  const { log, rules, later } = steps(t, { sayNumber: () => new Promise(done => { finish = done; }), steps: [{ may: () => true, need: 1, line: 'count' }] });
  rules.touch(0);
  rules.stop();
  finish();
  await later(20000);
  rules.touch(1);
  assert.deepEqual(log, ['step 0', '0 is 1 in 0']);
});
