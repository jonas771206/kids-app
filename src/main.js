import { showCard } from './card.js';
import { showEnding } from './ending.js';
import { SAVING, showHome } from './home.js';
import { lookForUpdate, useUpdate, watchSaving } from './offline.js';
import { createPractice } from './practice.js';
import { loadSettings, saveSettings } from './settings.js';
import { createSpeaker } from './speaker.js';
import { soundsFor } from './words.js';

const GROUNDS = ['#ffd23f', '#a6def7', '#ffc9d2', '#c9ecb4', '#ffcf9e', '#d9cdf9'];

const VOICE = { tap: 'voice/tap.mp3', slide: 'voice/slide.mp3' };

await useUpdate(); // before anything can be touched

const app = document.getElementById('app');
const settings = loadSettings();
const { sets, words } = await (await fetch('./words.json')).json();
const speaker = createSpeaker('./sounds/', {
  onPlay: path => { document.body.dataset.played = `${document.body.dataset.played ?? ''}${path} `; },
});
let card = null;     // the word card or the ending page, if one is open
let practice = null; // the rules running on it in practice alone
let saving = 'saving';

function change(name, value) {
  settings[name] = value;
  saveSettings(settings);
}

// Small children often tap twice. For a moment after a new page opens, the second tap must not press what is there now.
const SETTLE = 500; // ms
let opened = -SETTLE;
const turn = act => (...args) => { opened = performance.now(); act(...args); };
addEventListener('click', e => {
  const touched = e.detail > 0; // a keyboard does not tap twice
  if (touched && performance.now() - opened < SETTLE && e.target.closest('button:not(.letter, .picture)')) e.stopPropagation();
}, { capture: true });

function close() {
  practice?.stop();
  card?.destroy();
  practice = card = null;
}

function home() {
  close();
  showHome(app, {
    sets: sets.filter(s => words.some(w => w.set === s.id)),
    settings,
    saving,
    onPick: turn(id => { change('lastSet', id); open(words.filter(w => w.set === id), 0); }),
    onSetting: (name, value) => { change(name, value); home(); },
  });
}

function open(list, at, tapped = new Set()) {
  close();
  const { alone } = settings;
  speaker.preload([...list.flatMap(soundsFor), ...(alone ? Object.values(VOICE) : [])]);
  let letter = null; // the letter sound still playing, if any
  card = showCard(app, {
    word: list[at],
    position: at,
    total: list.length,
    pictures: settings.pictures,
    alone,
    ground: GROUNDS[at % GROUNDS.length],
    speaker,
    tapped,
    onNext: turn(() => (at + 1 < list.length ? open(list, at + 1) : alone ? ending(list) : home())),
    onBack: turn(() => open(list, at - 1)),
    onHome: turn(home),
    onPictures: on => { change('pictures', on); open(list, at, tapped); },
    onLetter: (i, sound) => {
      letter = sound;
      sound.then(() => { if (letter === sound) letter = null; });
      practice?.letter(i);
    },
    onSlideComplete: () => practice?.slideComplete(),
  });
  if (!alone) return;
  const shown = card;
  practice = createPractice({
    count: list[at].parts.length,
    firstWord: at === 0,
    glow: shown.glow,
    reveal: shown.revealPicture,
    // Waits for a letter that is still sounding. If something else cut that letter off, stays quiet.
    async say(line) {
      if (await letter !== 'stopped' && card === shown) speaker.play(VOICE[line]);
    },
  });
  practice.start();
}

function ending(list) {
  close();
  card = showEnding(app, { words: list, grounds: GROUNDS, speaker, onAgain: turn(() => open(list, 0)), onHome: turn(home) });
}

// iPads allow sound only from the end of a touch, so every one of them wakes it.
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, speaker.wake, { capture: true, passive: true });
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'keydown']) addEventListener(type, () => practice?.touched(), { passive: true });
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
