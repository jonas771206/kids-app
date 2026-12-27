// The first page: one large tile for each set of words.
import { el, icon, switchButton } from './dom.js';

export function showHome(root, { sets, settings, onPick, onSetting }) {
  const tiles = sets.map(set =>
    el('button', { class: 'tile', 'aria-label': set.n ? `${set.label} ${set.n}` : set.label, onclick: () => onPick(set.id) },
      set.icon ? icon(set.icon) : el('b', {}, set.label),
      set.n ? el('span', {}, String(set.n)) : null));
  root.replaceChildren(el('section', { class: 'home' },
    el('div', { class: 'tiles' }, ...tiles),
    el('div', { class: 'settings' }, switchButton('Pictures', 'picture', settings.pictures, on => onSetting('pictures', on)))));
}
