// The first page: a large button for words and one for counting.
import { el, switchButton } from './dom.js';

// For the adult: whether the app will open without internet.
export const SAVING = {
  saving: 'Saving to this iPad…',
  ready: 'Ready without internet',
  failed: 'Not saved yet. Connect to the internet and open again.',
};

export function showHome(root, { settings, saving, onStart, onCount, onSetting }) {
  root.replaceChildren(el('section', { class: 'home' },
    el('div', { class: 'starts' },
      el('button', { class: 'start', 'aria-label': 'Start', onclick: onStart }, 'abc'),
      onCount && el('button', { class: 'start count', 'aria-label': 'Count', onclick: onCount }, '123')),
    el('div', { class: 'settings' },
      el('p', { class: 'saving', role: 'status' }, SAVING[saving]),
      switchButton('Pictures', 'picture', settings.pictures, on => onSetting('pictures', on)))));
}
