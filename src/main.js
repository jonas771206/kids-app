import { showCard } from './card.js';
import { showHome } from './home.js';
import { loadSettings, saveSettings } from './settings.js';
import { createSpeaker } from './speaker.js';
import { soundsFor } from './words.js';

const GROUNDS = ['#ffd23f', '#a6def7', '#ffc9d2', '#c9ecb4', '#ffcf9e', '#d9cdf9'];

const app = document.getElementById('app');
const settings = loadSettings();
const { sets, words } = await (await fetch('./words.json')).json();
const speaker = createSpeaker('./sounds/', {
  onPlay: path => { document.body.dataset.played = `${document.body.dataset.played ?? ''}${path} `; },
});
let card = null;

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
    onPick: id => open(words.filter(w => w.set === id), 0),
    onSetting: (name, value) => { change(name, value); home(); },
  });
}

function open(list, at) {
  card?.destroy();
  speaker.preload(list.flatMap(soundsFor));
  card = showCard(app, {
    word: list[at],
    position: at,
    total: list.length,
    pictures: settings.pictures,
    ground: GROUNDS[at % GROUNDS.length],
    speaker,
    onNext: () => (at + 1 < list.length ? open(list, at + 1) : home()),
    onBack: () => open(list, at - 1),
    onHome: home,
    onPictures: on => { change('pictures', on); open(list, at); },
  });
}

// iPads allow sound only from the end of a touch, so every one of them wakes it.
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, speaker.wake, { capture: true, passive: true });
addEventListener('contextmenu', e => e.preventDefault());

home();
