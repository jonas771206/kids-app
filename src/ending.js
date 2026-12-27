// The page after the last word: the whole round at once, as the reward.
import { el, icon } from './dom.js';
import { joinedSound } from './words.js';

export function showEnding(root, { words, grounds, speaker, onMore, onHome }) {
  const page = el('section', { class: 'ending' },
    el('div', { class: 'prizes' }, ...words.map((w, i) =>
      el('button', { class: 'prize', style: `--ground:${grounds[i % grounds.length]}`, 'aria-label': w.word, onclick: () => speaker.play(joinedSound(w, w.parts.length)) },
        w.picture ? el('img', { src: `./pictures/${w.picture}`, alt: '', draggable: 'false' }) : w.word))),
    el('nav', {},
      el('button', { class: 'round', 'aria-label': 'Home', onclick: onHome }, icon('home')),
      el('button', { class: 'round', 'aria-label': 'More words', onclick: onMore }, icon('again'))));
  root.replaceChildren(page);
  return { destroy() { speaker.stop(); page.remove(); } };
}
