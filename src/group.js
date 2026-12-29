// One group of things to count: the things, then the number as the last one is touched.
import { el, icon } from './dom.js';
import { ROWS, thingPicture } from './counting.js';
import { answerTouch } from './touch.js';

export function showGroup(root, { thing, total, position, groups, scene, speaker, settling, onThing, onNext, onBack, onHome }) {
  const things = Array.from({ length: total }, (_, i) =>
    answerTouch(el('button', { class: 'thing', 'aria-label': thing }, el('img', { src: `./pictures/${thingPicture(thing)}`, alt: '', draggable: 'false' })),
      () => onThing(i), { ready: speaker.ready, busy: settling }));
  const rows = ROWS[total];
  let used = 0;
  const number = el('div', { class: 'number glossy', role: 'status' });
  const next = el('button', { class: 'round glossy next', 'aria-label': 'Next group', onclick: onNext }, icon('next'));

  const page = el('section', { class: 'group', style: `background-image:url(./scenes/${scene}.webp); --across:${Math.max(...rows)}; --down:${rows.length}`, 'data-total': total },
    el('div', { class: 'top' }, el('button', { class: 'round glossy', 'aria-label': 'Home', onclick: onHome }, icon('home'))),
    el('div', { class: 'field' }, el('div', { class: 'rows' }, ...rows.map(n => el('div', {}, ...things.slice(used, used += n))))),
    el('div', { class: 'sum' }, number, el('img', { class: 'peek', src: './scenes/cloud.webp', alt: '', draggable: 'false' })),
    el('nav', {},
      el('button', { class: 'round glossy', 'aria-label': 'Group before', disabled: position === 0, onclick: onBack }, icon('back')),
      el('div', { class: 'place', 'aria-hidden': 'true' }, ...Array.from({ length: groups }, (_, i) => el('i', { class: i === position ? 'here' : null }))),
      next));
  root.replaceChildren(page);

  return {
    count(i, n) { things[i].classList.add('counted'); if (n === total) number.textContent = total; },
    showNext() { next.classList.add('glow'); },
    destroy() { speaker.stop(); page.remove(); },
  };
}
