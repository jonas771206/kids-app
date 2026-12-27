// Plays one sound at a time. A new sound always stops the last one.
export function createSpeaker(base, {
  audio = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(),
  fetch = globalThis.fetch.bind(globalThis),
  onPlay = () => {},
} = {}) {
  // Play even when the iPad is in silent mode, where iPadOS allows it.
  try { navigator.audioSession.type = 'playback'; } catch { /* older iPadOS */ }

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

  // iPads pause audio until a touch, and again after a lock or a call ("interrupted").
  const wake = () => (audio.state === 'running' ? undefined : audio.resume()?.catch?.(() => {}));

  function stop() {
    const last = current;
    current = null;
    if (!last) return;
    try { last.source?.stop(); } catch { /* already over */ }
    last.finish('stopped');
  }

  function play(path) {
    stop();
    wake();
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

  return { play, stop, wake, ready: () => audio.state === 'running', preload: paths => { for (const p of paths) load(p).catch(() => {}); } };
}
