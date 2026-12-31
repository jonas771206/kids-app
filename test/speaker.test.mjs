import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpeaker } from '../src/speaker.js';

// The smallest Web Audio stand-in that behaves like an iPad: silent until resumed from a touch.
class FakeAudio {
  state = 'suspended';
  resumes = 0;
  sources = [];
  destination = {};
  close() { this.state = 'closed'; return Promise.resolve(); }
  resume() { this.resumes++; this.state = 'running'; return Promise.resolve(); }
  decodeAudioData(bytes, done) { done({ bytes }); }
  createBufferSource() {
    const s = { connect() {}, start() { s.started = true; }, stop() { s.stopped = true; }, onended: null };
    this.sources.push(s);
    return s;
  }
}
const settle = () => new Promise(r => setImmediate(r));
function rig(fetchSound = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })) {
  const made = [];
  const speaker = createSpeaker('./sounds/', { newAudio: () => { made.push(new FakeAudio()); return made.at(-1); }, fetch: fetchSound });
  return { audio: made[0], made, speaker };
}

test('plays to the end', async () => {
  const { audio, speaker } = rig();
  const done = speaker.play('letters/b.mp3');
  await settle();
  assert.ok(audio.sources[0].started);
  audio.sources[0].onended();
  assert.equal(await done, 'ended');
});

test('a new sound stops the last one', async () => {
  const { audio, speaker } = rig();
  const first = speaker.play('letters/b.mp3');
  await settle();
  speaker.play('letters/u.mp3');
  assert.equal(await first, 'stopped');
  assert.ok(audio.sources[0].stopped);
});

test('of many quick taps only the last is heard', async () => {
  const { audio, speaker } = rig();
  const results = ['b', 'u', 'g'].map(l => speaker.play(`letters/${l}.mp3`));
  await settle();
  assert.equal(audio.sources.length, 1);
  assert.deepEqual(await Promise.all(results.slice(0, 2)), ['stopped', 'stopped']);
});

test('wakes audio that the iPad paused, whatever the paused state is called', async () => {
  const { audio, speaker } = rig();
  audio.state = 'interrupted';
  speaker.wake();
  assert.equal(audio.resumes, 1);
  speaker.wake();
  assert.equal(audio.resumes, 1);
});

test('a sound that cannot load reports failure and can be tried again', async () => {
  let broken = true;
  const { speaker, audio } = rig(async () => broken ? { ok: false, status: 503 } : { ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
  assert.equal(await speaker.play('letters/b.mp3'), 'failed');
  broken = false;
  speaker.play('letters/b.mp3');
  await settle();
  assert.ok(audio.sources[0].started);
});

test('stop silences a sound that is still loading', async () => {
  const { audio, speaker } = rig();
  const done = speaker.play('letters/b.mp3');
  speaker.stop();
  await settle();
  assert.equal(await done, 'stopped');
  assert.equal(audio.sources.length, 0);
});

// After a lock, an iPad can say "running" while its sound is frozen, so the app starts again with fresh audio.
test('after a pause, the next touch starts fresh audio even if the old one claims to run', async () => {
  const { made, speaker } = rig();
  speaker.wake();
  assert.equal(speaker.ready(), true);
  speaker.paused();
  assert.equal(speaker.ready(), false);
  speaker.wake();
  assert.equal(made.length, 2);
  assert.equal(made[0].state, 'closed');
  assert.equal(speaker.ready(), true);
  speaker.play('letters/b.mp3');
  await settle();
  assert.ok(made[1].sources[0].started);
  speaker.wake();
  assert.equal(made.length, 2);
});

test('a sound stuck in frozen audio counts as failed, so the next one is not left waiting', async () => {
  const { speaker } = rig();
  speaker.wake();
  speaker.paused();
  const stuck = speaker.play('letters/b.mp3');
  await settle();
  speaker.wake();
  assert.equal(await stuck, 'failed');
});

// The child can pick nothing until a question has ended, so a stalled download must not hold it up for ever.
test('a sound that does not arrive in 3 seconds counts as failed, and is not played late', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let arrive;
  const { audio, speaker } = rig(() => new Promise(done => { arrive = done; }));
  let result;
  speaker.play('voice/more.mp3').then(r => { result = r; });
  t.mock.timers.tick(2999);
  await settle();
  assert.equal(result, undefined);
  t.mock.timers.tick(1);
  await settle();
  assert.equal(result, 'failed');
  arrive({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
  await settle();
  assert.equal(audio.sources.length, 0);
});

test('a sound that has begun may last longer than 3 seconds', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { audio, speaker } = rig();
  const done = speaker.play('voice/more.mp3');
  await settle();
  t.mock.timers.tick(10000);
  audio.sources[0].onended();
  assert.equal(await done, 'ended');
});
