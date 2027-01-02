// Building a word: its picture, a place for each letter, and the loose letters below.
import { createBuilding, mixed } from './building.js';
import { el, icon } from './dom.js';
import { tappable } from './frame.js';
import { sayInTurn } from './speaker.js';
import { joinedSound, letterSound } from './words.js';

const ASK = 'voice/build.mp3';
const MOVE = 150; // ms for a letter to get to its place
const pause = () => new Promise(done => setTimeout(done, 350));
const wordSound = word => joinedSound(word, word.parts.length);

export const buildSounds = words => [ASK, ...words.flatMap(w => [...w.parts.map(letterSound), wordSound(w)])];

// Returns the screen, and the rules that guide the child through it.
export function openBuilder(root, { word, position, total, pictures, ground, speaker, settling, onNext, onBack, onHome }) {
  const tiles = mixed(word.parts);
  let gone = false;
  const touch = { speaker, settling };

  const places = word.parts.map(() => el('span', { class: 'place-for' }));
  const loose = tiles.map((part, i) => tappable({ class: 'tile glossy', 'aria-label': `Letter ${part.text}` }, [part.text], () => rules.touch(i), touch));
  const showPicture = pictures && word.picture;
  // Hearing the word again is always one tap away: on the picture, or on its own button when there is none.
  const again = showPicture
    ? tappable({ class: 'picture', 'aria-label': 'Hear the word' }, [el('img', { src: `./pictures/${word.picture}`, alt: '', draggable: 'false' })], () => rules.hear(), touch)
    : tappable({ class: 'round glossy', 'aria-label': 'Hear the word' }, [icon('sound')], () => rules.hear(), touch);
  const next = el('button', { class: 'round glossy next', 'aria-label': 'Next word', onclick: onNext }, icon('next'));

  const tray = el('div', { class: 'tiles' }, ...loose);

  const page = el('section', { class: `card build ${showPicture ? '' : 'plain'}`, style: `--ground:${ground}; --letters:${word.parts.length}`, 'data-build': word.word },
    showPicture ? again : null,
    el('div', { class: 'page' },
      el('div', { class: 'top' },
        el('button', { class: 'round glossy', 'aria-label': 'Home', onclick: onHome }, icon('home')),
        showPicture ? null : again),
      el('div', { class: 'bench' }, el('div', { class: 'places', role: 'status' }, ...places), tray),
      el('nav', {},
        el('button', { class: 'round glossy', 'aria-label': 'Word before', disabled: position === 0, onclick: onBack }, icon('back')),
        el('div', { class: 'place', 'aria-hidden': 'true' }, ...Array.from({ length: total }, (_, i) => el('i', { class: i === position ? 'here' : null }))),
        next)));
  root.replaceChildren(page);

  const screen = {
    gone: () => gone,
    destroy() { gone = true; speaker.stop(); page.remove(); },
  };
  const say = (sounds, show) => sayInTurn(speaker, screen, sounds, show);
  const mark = (nodes, at) => nodes.forEach((node, i) => node.classList.toggle('said', i === at));

  const rules = createBuilding({
    letters: word.parts.map(p => p.text),
    tiles: tiles.map(p => p.text),
    async ask() {
      if (!await say([ASK])) return false;
      await pause();
      return !gone && say([wordSound(word)]);
    },
    sayLetter: i => say([letterSound(tiles[i])], at => mark(loose, at < 0 ? at : i)),
    sayWord: () => say([wordSound(word)]),
    async sayWhole() {
      page.classList.add('built');
      await pause();
      return !gone && say([...word.parts.map(letterSound), wordSound(word)], at => mark(places, at));
    },
    place(i, at) {
      const letter = el('span', {}, tiles[i].text);
      const from = loose[i].getBoundingClientRect();
      places[at].append(letter);
      places[at].classList.add('full');
      loose[i].disabled = true;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const to = places[at].getBoundingClientRect();
      letter.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: 'none' }], { duration: MOVE, easing: 'ease-out' });
    },
    glow(at) {
      // The glow is on what to touch: all the loose letters together, so that it does not give the answer away.
      places.forEach((place, i) => place.classList.toggle('to-fill', i === at));
      tray.classList.toggle('glow', at !== null && at !== 'next');
      next.classList.toggle('glow', at === 'next');
    },
  });
  return { screen, rules };
}
