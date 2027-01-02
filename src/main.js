import { createActivities } from './activities.js';
import { buildSounds, openBuilder } from './builder.js';
import { showCard } from './card.js';
import { createCounting, numberSound } from './counting.js';
import { createDeck, isShort } from './deck.js';
import { showEnding } from './ending.js';
import { showGroup } from './group.js';
import { SAVING, showHome } from './home.js';
import { showMath } from './math.js';
import { lookForUpdate, useUpdate, watchSaving } from './offline.js';
import { createPractice } from './practice.js';
import { loadSettings, saveSettings } from './settings.js';
import { createSpeaker } from './speaker.js';
import { joinedSound, soundsFor } from './words.js';

const GROUNDS = ['#ffd23f', '#a6def7', '#ffc9d2', '#c9ecb4', '#ffcf9e', '#d9cdf9'];

const ROUND = 6; // words or groups
const VOICE = { tap: 'voice/tap.mp3', slide: 'voice/slide.mp3', count: 'voice/count.mp3' };

await useUpdate(); // before anything can be touched

const app = document.getElementById('app');
const settings = loadSettings();
const { words, counting } = await (await fetch('./words.json')).json();
const speaker = createSpeaker('./sounds/', {
  onPlay: path => { document.body.dataset.played = `${document.body.dataset.played ?? ''}${path} `; },
});
const deck = createDeck(words);
const toBuild = createDeck(words);
const things = createDeck(counting?.things ?? []);
const totals = createDeck(counting?.numbers.map((_, i) => i + 1) ?? []);
let card = null;     // the word card, the word to build, the group, the puzzle, the math page or the ending page, if one is open
let practice = null; // the rules guiding the child through that word, group or puzzle
let saving = 'saving';

// Small children often tap twice. For a moment after a new page opens, the second tap must not press what is there now.
const SETTLE = 500; // ms
let opened = -SETTLE;
const settling = () => performance.now() - opened < SETTLE;
const turn = act => (...args) => { opened = performance.now(); act(...args); };
addEventListener('click', e => {
  const touched = e.detail > 0; // a keyboard does not tap twice
  if (touched && settling() && e.target.closest('button:not(.letter, .picture), .friend')) e.stopPropagation();
}, { capture: true });

function close() {
  practice?.stop();
  card?.destroy();
  practice = card = null;
}

function home() {
  close();
  showHome(app, {
    settings,
    saving,
    onStart: turn(startRound),
    onBuild: turn(startBuilding),
    onMath: counting && turn(math),
    onSetting: (name, value) => { settings[name] = value; saveSettings(settings); home(); },
  });
}

const allowed = word => settings.fourLetters || isShort(word);

function startRound() { open(deck.deal(ROUND, allowed), 0); }

function open(list, at) {
  close();
  speaker.preload([...list.flatMap(soundsFor), ...Object.values(VOICE)]);
  let letter = null; // the letter sound still playing, if any
  card = showCard(app, {
    word: list[at],
    position: at,
    total: list.length,
    pictures: settings.pictures,
    ground: GROUNDS[at % GROUNDS.length],
    speaker,
    onNext: turn(() => (at + 1 < list.length ? open(list, at + 1) : ending(list))),
    onBack: turn(() => open(list, at - 1)),
    onHome: turn(home),
    onLetter: (i, sound) => {
      letter = sound;
      sound.then(() => { if (letter === sound) letter = null; });
      practice?.letter(i);
    },
    onSlideComplete: () => practice?.slideComplete(),
  });
  const shown = card;
  practice = createPractice({
    count: list[at].parts.length,
    firstWord: at === 0,
    glow: shown.glow,
    reveal: shown.wakePicture,
    // Waits for a letter that is still sounding. If something else cut that letter off, stays quiet.
    async say(line) {
      if (await letter !== 'stopped' && card === shown) speaker.play(VOICE[line]);
    },
  });
  practice.start();
}

function ending(list, more = startRound) {
  close();
  const prizes = list.map(w => ({ name: w.word, sound: joinedSound(w, w.parts.length), picture: w.picture }));
  card = showEnding(app, { prizes, grounds: GROUNDS, speaker, more: 'More words', onMore: turn(more), onHome: turn(home) });
}

function startBuilding() {
  const list = toBuild.deal(ROUND, allowed);
  speaker.preload(buildSounds(list));
  openBuild(list, 0);
}

function openBuild(list, at) {
  close();
  const { screen, rules } = openBuilder(app, {
    word: list[at],
    position: at,
    total: list.length,
    pictures: settings.pictures,
    ground: GROUNDS[at % GROUNDS.length],
    speaker,
    settling,
    onNext: turn(() => (at + 1 < list.length ? openBuild(list, at + 1) : ending(list, startBuilding))),
    onBack: turn(() => openBuild(list, at - 1)),
    onHome: turn(home),
  });
  card = screen;
  practice = rules;
  practice.start();
}

const soundOf = n => numberSound(counting.numbers[n - 1]);

// Six groups of different things, from small to large.
function startCounting() {
  const kinds = things.deal(ROUND);
  openGroup(totals.deal(ROUND).sort((a, b) => a - b).map((total, i) => ({ total, thing: kinds[i] })), 0);
}

function openGroup(groups, at) {
  close();
  const { total, thing } = groups[at];
  speaker.preload([...counting.numbers.map(numberSound), VOICE.count]);
  const shown = card = showGroup(app, {
    thing,
    total,
    position: at,
    groups: groups.length,
    scene: counting.scenes[thing],
    speaker,
    settling,
    onThing: i => practice?.touch(i),
    onNext: turn(() => (at + 1 < groups.length ? openGroup(groups, at + 1) : countingEnding(groups))),
    onBack: turn(() => openGroup(groups, at - 1)),
    onHome: turn(home),
  });
  practice = createCounting({
    total,
    sayNumber: n => speaker.play(soundOf(n)),
    sayHint: () => speaker.play(VOICE.count),
    onCount: shown.count,
    onTotal: shown.showNext,
  });
  practice.start();
}

function countingEnding(groups) {
  close();
  const prizes = groups.map(({ total }) => ({ name: String(total), sound: soundOf(total) }));
  card = showEnding(app, { prizes, grounds: GROUNDS, speaker, more: 'More groups', onMore: turn(startCounting), onHome: turn(home) });
}

const activities = counting && createActivities({ root: app, speaker, settling, counting });

function math() {
  close();
  card = showMath(app, {
    activities: [{ id: 'count', name: 'Count' }, ...Object.entries(activities).map(([id, { name }]) => ({ id, name }))],
    grounds: GROUNDS,
    onPick: turn(id => (id === 'count' ? startCounting() : startPuzzles(id))),
    onHome: turn(home),
  });
}

function startPuzzles(id) {
  const list = activities[id].make();
  speaker.preload(activities[id].sounds(list));
  openPuzzle(id, list, 0);
}

function openPuzzle(id, list, at) {
  close();
  const { screen, rules } = activities[id].open(list[at], {
    kind: id,
    scene: list[at].scene,
    position: at,
    rounds: list.length,
    onNext: turn(() => (at + 1 < list.length ? openPuzzle(id, list, at + 1) : puzzlesEnding(id, list))),
    onBack: turn(() => openPuzzle(id, list, at - 1)),
    onHome: turn(home),
  });
  card = screen;
  practice = rules;
  practice.start();
}

function puzzlesEnding(id, list) {
  close();
  card = showEnding(app, { prizes: list.map(activities[id].prize), grounds: GROUNDS, speaker, more: 'More puzzles', onMore: turn(() => startPuzzles(id)), onHome: turn(home) });
}

// iPads allow sound only from the end of a touch, so every one of them wakes it.
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, speaker.wake, { capture: true, passive: true });
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'keydown']) addEventListener(type, () => practice?.touched(), { passive: true });
for (const type of ['contextmenu', 'gesturestart']) addEventListener(type, e => e.preventDefault()); // gesturestart is a pinch

home();
// Loaded ahead, so that a group never opens on an empty background.
for (const scene of new Set(Object.values(counting?.scenes ?? {}))) new Image().src = `./scenes/${scene}.webp`;

const save = () => watchSaving(state => {
  saving = state;
  document.querySelector('.saving')?.replaceChildren(SAVING[state]);
});
save();
addEventListener('online', () => { if (saving === 'failed') save(); });

// Home Screen apps are often only paused, not closed. Coming back to the first page counts as opening the app again.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  speaker.paused();
  if (saving === 'failed') return save();
  if (!card) await useUpdate(() => !card);
  lookForUpdate();
});
