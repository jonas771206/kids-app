// The first page: one large tile for each set of words.
import { el, icon, switchButton } from './dom.js';

// For the adult: whether the app will open without internet.
export const SAVING = {
  saving: 'Saving to this iPad…',
  ready: 'Ready without internet',
  failed: 'Not saved yet. Connect to the internet and open again.',
};

export function showHome(root, { sets, settings, saving, onPick, onSetting }) {
  const tiles = sets.map(set =>
    el('button', { class: 'tile', 'aria-label': set.n ? `${set.label} ${set.n}` : set.label, 'aria-current': set.id === settings.lastSet && 'true', onclick: () => onPick(set.id) },
      set.icon ? icon(set.icon) : el('b', {}, set.label),
      set.n ? el('span', {}, String(set.n)) : null));
  root.replaceChildren(el('section', { class: 'home' },
    el('div', { class: 'tiles' }, ...tiles),
    el('div', { class: 'settings' },
      el('p', { class: 'saving', role: 'status' }, SAVING[saving]),
      el('div', { class: 'switches' },
        switchButton('Practice alone', 'child', settings.alone, on => onSetting('alone', on), true),
        switchButton('Pictures', 'picture', settings.pictures, on => onSetting('pictures', on), true)))));
}
