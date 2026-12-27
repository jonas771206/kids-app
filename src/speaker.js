// Plays one sound at a time. A new sound always stops the last one.
export function createSpeaker(base, {
  newAudio = () => new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(),
  fetch = globalThis.fetch.bind(globalThis),
  onPlay = () => {},
} = {}) {
  // Play even when the iPad is in silent mode, where iPadOS allows it.
  try { navigator.audioSession.type = 'playback'; } catch { /* older iPadOS */ }

  let audio = newAudio();
  let doubtful = false; // true once the iPad has paused the app
  const loaded = new Map(); // path -> promise of the decoded sound
  let current = null;       // { source, finish }

  function load(path) {
    if (!loaded.has(path)) {
      const sound = fetch(base + path)
        .then(r => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.arrayBuffer(); })
        .then(bytes => new Promise((done, fail) => audio.decodeAudioData(bytes, done, fail)));
      loaded.set(path, sound);
      sound.catch(() => loaded.delete(path)); // so that a later tap tries again
    }
    return loaded.get(path);
  }

  const ready = () => audio.state === 'running' && !doubtful;

  // Call from the end of a touch: iPads allow sound only from there, and pause it again after a lock or a call.
  // After such a pause an iPad can say "running" while nothing plays (WebKit bugs 263627 and 276016), so start afresh.
  function wake() {
    if (doubtful) {
      doubtful = false;
      const old = audio;
      audio = newAudio();
      finish('failed'); // not "stopped", so that a slide goes on to the joined part
      old.close()?.catch?.(() => {});
    }
    if (audio.state !== 'running') audio.resume()?.catch?.(() => {});
  }

  function finish(result) {
    const last = current;
    current = null;
    if (!last) return;
    try { last.source?.stop(); } catch { /* already over */ }
    last.finish(result);
  }
  const stop = () => finish('stopped');

  function play(path) {
    stop();
    if (audio.state !== 'running') audio.resume()?.catch?.(() => {});
    return new Promise(finish => {
      const mine = current = { source: null, finish };
      const end = result => { if (current === mine) { current = null; finish(result); } };
      load(path).then(sound => {
        if (current !== mine) return;
        mine.source = audio.createBufferSource();
        mine.source.buffer = sound;
        mine.source.connect(audio.destination);
        mine.source.onended = () => end('ended');
        mine.source.start();
        onPlay(path);
      }).catch(() => end('failed'));
    });
  }

  return { play, stop, wake, ready, paused: () => { doubtful = true; }, preload: paths => { for (const p of paths) load(p).catch(() => {}); } };
}
