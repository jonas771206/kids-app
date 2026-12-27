// Small helpers for building the page.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.filter(c => c != null));
  return node;
}

const SHAPES = {
  back: '<path d="M27 9 14 22l13 13"/>',
  next: '<path d="m17 9 13 13-13 13"/>',
  home: '<path d="M7 22 22 8l15 14M12 19v17h20V19"/>',
  again: '<path d="M35 14a15 15 0 1 0 2 8M36 5v10H26"/>',
  child: '<circle cx="22" cy="13" r="7"/><path d="M8 38c0-9 6-14 14-14s14 5 14 14"/>',
  picture: '<rect x="5" y="8" width="34" height="28" rx="5"/><circle cx="15" cy="17" r="2.5"/><path d="m8 33 10-10 6 6 5-5 8 8"/>',
  apple: '<path fill="#e23d2f" d="M22 14c-4-4-14-3-14 8 0 9 6 16 10 16 2 0 2-1 4-1s2 1 4 1c4 0 10-7 10-16 0-11-10-12-14-8z"/><path d="M22 14c0-5 1-7 4-9"/><path fill="#4fae4a" d="M26 9c3-4 7-4 9-3-1 4-5 6-9 3z"/>',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 44 44');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = SHAPES[name];
  return svg;
}

// With "written", the label also shows, for the adult.
export const switchButton = (label, shape, on, onChange, written = false) =>
  el('button', { class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label, onclick: () => onChange(!on) }, icon(shape), written ? el('span', {}, label) : null, el('i'));
