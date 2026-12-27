import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpeaker } from '../src/speaker.js';

// The smallest Web Audio stand-in that behaves like an iPad: silent until resumed from a touch.
class FakeAudio {
  state = 'suspended';
  resumes = 0;
  sources = [];
  destination = {};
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
  const audio = new FakeAudio();
  return { audio, speaker: createSpeaker('./sounds/', { audio, fetch: fetchSound }) };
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
