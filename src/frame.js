// What every math puzzle has around it: the scene, the buttons and the dots. The activity puts its own things inside.
import { el, icon } from './dom.js';
import { thingPicture } from './counting.js';
import { answerTouch } from './touch.js';

export const picture = thing => el('img', { src: `./pictures/${thingPicture(thing)}`, alt: '', draggable: 'false' });
export const block = name => el('div', { class: `number glossy ${name}`, role: 'status' });

export const tappable = (props, content, act, { speaker, settling }) => answerTouch(el('button', props, ...content), act, { ready: speaker.ready, busy: settling });

export function showFrame(root, { kind, scene, position, rounds, speaker, onNext, onBack, onHome }, ...content) {
  const next = el('button', { class: 'round glossy next', 'aria-label': 'Next puzzle', onclick: onNext }, icon('next'));
  const page = el('section', { class: 'math', 'data-kind': kind, style: `background-image:url(./scenes/${scene}.webp)`, 'data-position': position },
    el('div', { class: 'top' }, el('button', { class: 'round glossy', 'aria-label': 'Home', onclick: onHome }, icon('home'))),
    ...content,
    el('nav', {},
      el('button', { class: 'round glossy', 'aria-label': 'Puzzle before', disabled: position === 0, onclick: onBack }, icon('back')),
      el('div', { class: 'place', 'aria-hidden': 'true' }, ...Array.from({ length: rounds }, (_, i) => el('i', { class: i === position ? 'here' : null }))),
      next));
  root.replaceChildren(page);
  let gone = false;
  return {
    finish() { next.classList.add('glow'); },
    gone: () => gone,
    destroy() { gone = true; speaker.stop(); page.remove(); },
  };
}
