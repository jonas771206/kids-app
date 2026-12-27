// The first page: one large button that starts a round of words.
import { el, icon, switchButton } from './dom.js';

// For the adult: whether the app will open without internet.
export const SAVING = {
  saving: 'Saving to this iPad…',
  ready: 'Ready without internet',
  failed: 'Not saved yet. Connect to the internet and open again.',
};

export function showHome(root, { settings, saving, onStart, onSetting }) {
  root.replaceChildren(el('section', { class: 'home' },
    el('button', { class: 'start', 'aria-label': 'Start', onclick: onStart }, icon('start')),
    el('div', { class: 'settings' },
      el('p', { class: 'saving', role: 'status' }, SAVING[saving]),
      switchButton('Pictures', 'picture', settings.pictures, on => onSetting('pictures', on)))));
}
