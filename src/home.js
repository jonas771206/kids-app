// The first page: a large button for words and one for math.
import { el, switchButton } from './dom.js';

// For the adult: whether the app will open without internet.
export const SAVING = {
  saving: 'Saving to this iPad…',
  ready: 'Ready without internet',
  failed: 'Not saved yet. Connect to the internet and open again.',
};

const picture = (name, file) => el('img', { class: name, src: `./${file}`, alt: '', draggable: 'false' });

export function showHome(root, { settings, saving, onStart, onMath, onSetting }) {
  root.replaceChildren(el('section', { class: 'home' },
    picture('cloud', 'scenes/cloud.webp'),
    picture('cloud right', 'scenes/cloud.webp'),
    el('div', { class: 'starts' },
      el('div', {}, picture('friend', 'pictures/bug.webp'),
        el('button', { class: 'start glossy', 'aria-label': 'Start', onclick: onStart }, 'abc')),
      onMath && el('div', {}, picture('friend', 'pictures/pig.webp'),
        el('button', { class: 'start glossy count', 'aria-label': 'Math', onclick: onMath }, '123'))),
    el('div', { class: 'settings' },
      el('p', { class: 'saving', role: 'status' }, SAVING[saving]),
      el('div', { class: 'switches' },
        switchButton('4-letter words', 'four', settings.fourLetters, on => onSetting('fourLetters', on)),
        switchButton('Pictures', 'picture', settings.pictures, on => onSetting('pictures', on))))));
}
