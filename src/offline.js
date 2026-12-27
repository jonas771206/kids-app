// Saving the app on the iPad, and bringing in updates only when nobody is playing.
const worker = navigator.serviceWorker;

// Switches to an update that has already been downloaded, by opening the page again.
// isFree says whether nobody is playing. Returns false if there is no update or this is not the moment.
export async function useUpdate(isFree = () => true) {
  const waiting = (await worker?.getRegistration().catch(() => null))?.waiting;
  if (!waiting || !worker.controller) return false;
  // Chrome forgets the switch if the page asks for one more file just after it, so let the page finish loading.
  if (document.readyState !== 'complete') await new Promise(done => addEventListener('load', done, { once: true }));
  await new Promise(done => setTimeout(done, 200));
  if (!isFree()) return false;
  return new Promise(done => {
    const switched = () => { if (isFree()) location.reload(); };
    worker.addEventListener('controllerchange', switched, { once: true });
    waiting.postMessage('use this version');
    setTimeout(() => {
      worker.removeEventListener('controllerchange', switched); // never reload once somebody may be playing
      done(false); // carry on with this version, and try again next time
    }, 3000);
  });
}

// Reports 'saving', then 'ready' or 'failed'.
export async function watchSaving(onState) {
  onState('saving');
  try {
    const saved = await worker.register('./sw.js', { updateViaCache: 'none' });
    if (saved.active) return onState('ready');
    const coming = saved.installing ?? saved.waiting;
    const check = () => {
      if (coming.state === 'activated') onState('ready');
      if (coming.state === 'redundant') onState('failed');
    };
    coming.addEventListener('statechange', check);
    check();
  } catch { onState('failed'); }
}

export async function lookForUpdate() {
  try { await (await worker.getRegistration()).update(); } catch { /* no internet: try again next time */ }
}
