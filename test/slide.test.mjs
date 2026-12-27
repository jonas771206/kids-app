import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createSlide } from '../src/slide.js';

// A stand-in player: logs each sound, which lasts until end() is called or another sound starts.
function rig(count = 3) {
  const log = [];
  let finish = () => {};
  const start = name => {
    finish('stopped');
    log.push(name);
    return new Promise(resolve => { finish = resolve; });
  };
  const completed = [];
  const slide = createSlide({
    count,
    playLetter: i => start(`L${i}`),
    playStop: n => start(`S${n}`),
    stop: () => finish('stopped'),
    onChange: () => {},
    onComplete: () => completed.push(log.at(-1)),
  });
  return { slide, log, completed, end: async () => { finish('ended'); await settle(); } };
}
const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const tick = async ms => { mock.timers.tick(ms); await settle(); };

test.beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
test.afterEach(() => mock.timers.reset());

test('stop at "bu"', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(1); slide.move(2); slide.up();
  await end(); await tick(1000);
  assert.deepEqual(log, ['L0', 'L1', 'S2']);
});

test('the whole word', async () => {
  const { slide, log, completed, end } = rig();
  slide.down(0); slide.move(1); slide.move(2); slide.move(3); slide.up();
  await end(); await tick(1000);
  assert.deepEqual(log, ['L0', 'L1', 'L2', 'S3']);
  assert.deepEqual(completed, ['S3']);
});

test('the first letter is said once, not twice', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(1); slide.up();
  await end(); await tick(1000);
  assert.deepEqual(log, ['L0']);
});

test('a very fast slide says only the letter it lands on', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(3); slide.up();
  await end(); await tick(1000);
  assert.deepEqual(log, ['L2', 'S3']);
});

test('a finger resting on the screen counts as stopped after 550 ms', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(2); await end();
  await tick(549);
  assert.deepEqual(log, ['L1']);
  await tick(1);
  assert.deepEqual(log, ['L1', 'S2']);
  slide.move(3); await end(); slide.up(); await tick(1000);
  assert.deepEqual(log, ['L1', 'S2', 'L2', 'S3']);
});

test('small movements within a letter do not delay the joined part', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(2); await end();
  await tick(400); slide.move(2); await tick(150);
  assert.deepEqual(log, ['L1', 'S2']);
});

test('while the arrow is still moving, the joined part waits', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(2); await end();
  for (let i = 0; i < 4; i++) { await tick(300); slide.moving(); }
  assert.deepEqual(log, ['L1']);
  await tick(550); await end();
  assert.deepEqual(log, ['L1', 'S2']);
  slide.moving(); await tick(1000);
  assert.deepEqual(log, ['L1', 'S2']); // already said in this pull
});

test('moving on while a part waits for its letter to end forgets that part', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(2); await tick(600);
  slide.moving(); await end(); await tick(100);
  assert.deepEqual(log, ['L1']);
});

test('sliding back says the shorter part and no letter', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(3); await end(); await tick(550); await end();
  slide.move(2); slide.up(); await tick(1000);
  assert.deepEqual(log, ['L2', 'S3', 'S2']);
});

test('sliding back to the first letter says that letter', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(2); await end(); await tick(550); await end();
  slide.move(1); slide.up(); await tick(1000);
  assert.deepEqual(log, ['L1', 'S2', 'L0']);
});

test('the joined part waits for the letter to end', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(2); slide.up();
  await tick(5000);
  assert.deepEqual(log, ['L1']);
  await end();
  assert.deepEqual(log, ['L1', 'S2']);
});

test('lifting and resting do not say the part twice', async () => {
  const { slide, log, completed, end } = rig();
  slide.down(0); slide.move(3); await end(); await tick(550); await end();
  slide.up(); slide.up(); await tick(1000);
  assert.deepEqual(log, ['L2', 'S3']);
  assert.equal(completed.length, 1);
});

test('touching the same place again repeats the part', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(2); slide.up(); await end(); await end();
  slide.down(2); slide.up(); await tick(1000);
  assert.deepEqual(log, ['L1', 'S2', 'S2']);
});

test('reset cancels a part that is waiting', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(2); slide.up(); slide.reset();
  await end(); await tick(2000);
  assert.deepEqual(log, ['L1']);
});

test('a new pull cancels a part that is waiting from the last one', async () => {
  const { slide, log, end } = rig();
  slide.down(0); slide.move(3); slide.up();
  slide.down(1); await end(); await tick(2000); await end();
  assert.ok(!log.includes('S3'), log.join());
});

test('works for a word with four dots', async () => {
  const { slide, log, end } = rig(4);
  slide.down(0); slide.move(3); slide.up(); await end(); await end();
  slide.down(3); slide.move(4); slide.up(); await end(); await tick(1000);
  assert.deepEqual(log, ['L2', 'S3', 'L3', 'S4']);
});
