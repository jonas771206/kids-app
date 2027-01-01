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
  plus: '<path d="M22 6v32M6 22h32"/>',
  minus: '<path d="M6 22h32"/>',
  equals: '<path d="M6 14h32M6 30h32"/>',
  four: '<g fill="currentColor"><circle cx="6" cy="22" r="3"/><circle cx="16.7" cy="22" r="3"/><circle cx="27.3" cy="22" r="3"/><circle cx="38" cy="22" r="3"/></g>',
  sound: '<path d="M6 17v10h7l10 8V9l-10 8zM30 16a9 9 0 0 1 0 12M35 11a16 16 0 0 1 0 22"/>',
  picture: '<rect x="5" y="8" width="34" height="28" rx="5"/><circle cx="15" cy="17" r="2.5"/><path d="m8 33 10-10 6 6 5-5 8 8"/>',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 44 44');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = SHAPES[name];
  return svg;
}

export const switchButton = (label, shape, on, onChange) =>
  el('button', { class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label, onclick: () => onChange(!on) }, icon(shape), el('span', {}, label), el('i'));
