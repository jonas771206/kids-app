// The first page: large buttons for reading words, building words and math.
import { el, switchButton } from './dom.js';

// For the adult: whether the app will open without internet.
export const SAVING = {
  saving: 'Saving to this iPad…',
  ready: 'Ready without internet',
  failed: 'Not saved yet. Connect to the internet and open again.',
};

const picture = (name, file, onclick = () => {}) => el('img', { class: name, src: `./${file}`, alt: '', draggable: 'false', onclick });

export function showHome(root, { settings, saving, onStart, onBuild, onMath, onSetting }) {
  root.replaceChildren(el('section', { class: 'home' },
    picture('cloud', 'scenes/cloud.webp'),
    picture('cloud right', 'scenes/cloud.webp'),
    el('div', { class: 'starts' },
      el('div', {}, picture('friend', 'pictures/bug.webp', onStart),
        el('button', { class: 'start glossy', 'aria-label': 'Start', onclick: onStart }, 'abc')),
      el('div', {}, picture('friend', 'pictures/cub.webp', onBuild),
        el('button', { class: 'start glossy build-start', 'aria-label': 'Build words', onclick: onBuild }, el('span', {}, 'a'), el('span', {}, 'b'), el('span'))),
      onMath && el('div', {}, picture('friend', 'pictures/pig.webp', onMath),
        el('button', { class: 'start glossy count', 'aria-label': 'Math', onclick: onMath }, '123'))),
    el('div', { class: 'settings' },
      el('p', { class: 'saving', role: 'status' }, SAVING[saving]),
      el('div', { class: 'switches' },
        switchButton('4-letter words', 'four', settings.fourLetters, on => onSetting('fourLetters', on)),
        switchButton('Pictures', 'picture', settings.pictures, on => onSetting('pictures', on))))));
}
