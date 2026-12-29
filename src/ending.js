// The page after the last word or group: the whole round at once, as the reward.
// Each prize has a name, the sound it makes and, if there is one, a picture. Without a picture, its own "show" or else the name is on it.
import { el, icon } from './dom.js';

export function showEnding(root, { prizes, grounds, speaker, more, onMore, onHome }) {
  const page = el('section', { class: 'ending' },
    el('div', { class: 'prizes' }, ...prizes.map((p, i) =>
      el('button', { class: `prize glossy${p.name.length > 5 && !p.picture && !p.show ? ' small-text' : ''}`, style: `--ground:${grounds[i % grounds.length]}`, 'aria-label': p.name, onclick: () => speaker.play(p.sound) },
        p.picture ? el('img', { src: `./pictures/${p.picture}`, alt: '', draggable: 'false' }) : p.show ?? p.name))),
    el('nav', {},
      el('button', { class: 'round glossy', 'aria-label': 'Home', onclick: onHome }, icon('home')),
      el('button', { class: 'round glossy next', 'aria-label': more, onclick: onMore }, icon('again'))));
  root.replaceChildren(page);
  return { destroy() { speaker.stop(); page.remove(); } };
}
