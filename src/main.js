import { showCard } from './card.js';
import { SAVING, showHome } from './home.js';
import { lookForUpdate, useUpdate, watchSaving } from './offline.js';
import { loadSettings, saveSettings } from './settings.js';
import { createSpeaker } from './speaker.js';
import { soundsFor } from './words.js';

const GROUNDS = ['#ffd23f', '#a6def7', '#ffc9d2', '#c9ecb4', '#ffcf9e', '#d9cdf9'];

await useUpdate(); // before anything can be touched

const app = document.getElementById('app');
const settings = loadSettings();
const { sets, words } = await (await fetch('./words.json')).json();
const speaker = createSpeaker('./sounds/', {
  onPlay: path => { document.body.dataset.played = `${document.body.dataset.played ?? ''}${path} `; },
});
let card = null;
let saving = 'saving';

function change(name, value) {
  settings[name] = value;
  saveSettings(settings);
}

function home() {
  card?.destroy();
  card = null;
  showHome(app, {
    sets: sets.filter(s => words.some(w => w.set === s.id)),
    settings,
    saving,
    onPick: id => open(words.filter(w => w.set === id), 0),
    onSetting: (name, value) => { change(name, value); home(); },
  });
}

function open(list, at, tapped = new Set()) {
  card?.destroy();
  speaker.preload(list.flatMap(soundsFor));
  card = showCard(app, {
    word: list[at],
    position: at,
    total: list.length,
    pictures: settings.pictures,
    ground: GROUNDS[at % GROUNDS.length],
    speaker,
    tapped,
    onNext: () => (at + 1 < list.length ? open(list, at + 1) : home()),
    onBack: () => open(list, at - 1),
    onHome: home,
    onPictures: on => { change('pictures', on); open(list, at, tapped); },
  });
}

// iPads allow sound only from the end of a touch, so every one of them wakes it.
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, speaker.wake, { capture: true, passive: true });
for (const type of ['contextmenu', 'gesturestart']) addEventListener(type, e => e.preventDefault()); // gesturestart is a pinch

home();

const save = () => watchSaving(state => {
  saving = state;
  document.querySelector('.saving')?.replaceChildren(SAVING[state]);
});
save();
addEventListener('online', () => { if (saving === 'failed') save(); });

// Home Screen apps are often only paused, not closed. Coming back to the tiles counts as opening the app again.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  speaker.paused();
  if (saving === 'failed') return save();
  if (!card) await useUpdate(() => !card);
  lookForUpdate();
});
