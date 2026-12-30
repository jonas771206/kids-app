// The page behind "123": one large button for each math activity, each showing a small piece of it.
import { el, icon } from './dom.js';
import { bar } from './choices.js';
import { picture } from './frame.js';

const SHOWS = {
  count: () => '123',
  more: () => el('span', { class: 'mini-more' }, picture('pig'), el('span', {}, picture('pig'), picture('pig'), picture('pig'))),
  add: () => '2+1',
  take: () => '3−1',
  next: () => el('span', { class: 'mini-next' }, picture('bug'), picture('bun'), picture('bug'), el('span', { class: 'hole' })),
  long: () => el('span', { class: 'mini-long' }, el('span', bar(100, '#e23d2f')), el('span', bar(52, '#1f7ae0'))),
};

// activities: a list of { id, name }
export function showMath(root, { activities, grounds, onPick, onHome }) {
  const page = el('section', { class: 'ending menu' },
    el('div', { class: 'prizes' }, ...activities.map(({ id, name }, i) =>
      el('button', { class: 'prize glossy', style: `--ground:${grounds[i % grounds.length]}`, 'aria-label': name, onclick: () => onPick(id) }, SHOWS[id]()))),
    el('nav', {}, el('button', { class: 'round glossy', 'aria-label': 'Home', onclick: onHome }, icon('home'))));
  root.replaceChildren(page);
  return { destroy() { page.remove(); } };
}
