import test from 'node:test';
import assert from 'node:assert/strict';
import { ROWS, createCounting } from '../src/counting.js';

// Opens a group. Unless told otherwise, the hint it starts with is not in the log.
function group(t, { hinted = false, ...options } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const log = [];
  const counting = createCounting({
    total: 3,
    sayNumber: async n => { log.push(`say ${n}`); return 'ended'; },
    sayHint: () => log.push('hint'),
    onCount: (i, n) => log.push(`${i} is ${n}`),
    onTotal: () => log.push('total'),
    ...options,
  });
  counting.start();
  if (!hinted) log.length = 0;
  return { log, counting, later: async ms => { await new Promise(setImmediate); t.mock.timers.tick(ms); await new Promise(setImmediate); } };
}

test('counts in the order of touching, and then says the total again', async t => {
  const { log, counting, later } = group(t);
  for (const i of [2, 0, 1]) await counting.touch(i);
  await later(1000);
  assert.deepEqual(log, ['2 is 1', 'say 1', '0 is 2', 'say 2', '1 is 3', 'say 3', 'total', 'say 3']);
});

test('a thing counts only once, also after the end', async t => {
  const { log, counting, later } = group(t);
  for (const i of [0, 0, 1, 0, 2, 2]) await counting.touch(i);
  await later(1000);
  counting.touch(1);
  await later(1000);
  assert.deepEqual(log.filter(l => l.startsWith('say')), ['say 1', 'say 2', 'say 3', 'say 3']);
});

test('a touch does nothing while a number is still being said', async t => {
  let finish;
  const { log, counting } = group(t, { sayNumber: () => new Promise(done => { finish = done; }) });
  counting.touch(0);
  counting.touch(1); // too soon
  assert.deepEqual(log, ['0 is 1']);
  finish('ended');
  await new Promise(setImmediate);
  counting.touch(1);
  assert.deepEqual(log, ['0 is 1', '1 is 2']);
});

test('leaving stops the total and the reminder', async t => {
  for (const touches of [[0, 1, 2], [0]]) {
    const { log, counting, later } = group(t);
    for (const i of touches) await counting.touch(i);
    counting.stop();
    log.length = 0;
    await later(20000);
    counting.touch(1);
    assert.deepEqual(log, []);
    t.mock.timers.reset();
  }
});

test('says what to do on every group, and once more after 8 quiet seconds', async t => {
  const { log, later } = group(t, { hinted: true });
  assert.deepEqual(log, ['hint']);
  await later(8000);
  await later(20000);
  assert.deepEqual(log, ['hint', 'hint']);
});

test('a finger moving or lifting just after the last number does not lose the total', async t => {
  const { log, counting, later } = group(t);
  for (const i of [0, 1, 2]) await counting.touch(i);
  await later(100);
  counting.touched();
  await later(1000);
  assert.ok(log.includes('total'));
});

test('the total still comes if a sound fails', async t => {
  const { log, counting, later } = group(t, { total: 1, sayNumber: async () => 'failed' });
  counting.touch(0);
  await later(1000);
  assert.ok(log.includes('total'));
});

test('every group from 1 to 10 has rows that add up', () => {
  for (let n = 1; n <= 10; n++) assert.equal(ROWS[n].reduce((a, b) => a + b), n);
});
