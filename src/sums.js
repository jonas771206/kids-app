// The puzzles where the child taps and counts: put together, and take away.
import { el } from './dom.js';
import { ROWS } from './counting.js';
import { block, picture, showFrame } from './frame.js';
import { answerTouch } from './touch.js';

const sign = text => el('span', { class: 'sign' }, text);

// Buttons for the things from one place in the list to another, in rows.
function bunch(things, total) {
  let used = 0;
  return el('div', { class: 'rows' }, ...ROWS[total].map(k => el('div', {}, ...things.slice(used, used += k))));
}
const buttons = (total, { thing, onThing, speaker, settling }) => Array.from({ length: total }, (_, i) =>
  answerTouch(el('button', { class: 'thing', 'aria-label': thing }, picture(thing)), () => onThing(i), { ready: speaker.ready, busy: settling }));

// "= 5", hidden until the last thing is tapped.
function result() {
  const number = block('large');
  const node = el('div', { class: 'result' }, sign('='), number);
  return { node, show(n) { number.textContent = n; node.classList.add('shown'); } };
}

export function showAdd(root, { puzzle: { thing, total, parts }, onThing, ...rest }) {
  const things = buttons(total, { thing, onThing, ...rest });
  const numbers = parts.map(() => block('small'));
  const groups = [things.slice(0, parts[0]), things.slice(parts[0])].map((list, i) => el('div', { class: 'part' }, bunch(list, parts[i]), numbers[i]));
  const sum = result();
  const across = parts.reduce((n, p) => n + Math.max(...ROWS[p]), 0);
  const frame = showFrame(root, rest,
    el('div', { class: 'work', style: `--across:${across}; --down:${Math.max(...parts.map(p => ROWS[p].length))}` }, groups[0], sign('+'), groups[1]), sum.node);
  return {
    ...frame,
    step(at) { groups.forEach((g, i) => g.classList.toggle('later', i > at)); },
    count(i, n, at) {
      things[i].classList.add('counted');
      if (n < parts[at]) return;
      numbers[at].textContent = n;
      if (at) sum.show(total);
    },
    say(i) { things.forEach((t, n) => t.classList.toggle('said', n === i)); },
  };
}

export function showTake(root, { puzzle: { thing, total, away }, onThing, ...rest }) {
  const things = buttons(total, { thing, onThing, ...rest });
  const numbers = [block('small'), block('small')];
  numbers[0].textContent = total;
  numbers[1].textContent = away;
  const sum = result();
  const frame = showFrame(root, rest,
    el('div', { class: 'work', style: `--across:${Math.max(...ROWS[total])}; --down:${ROWS[total].length}` },
      bunch(things, total), el('div', { class: 'equation' }, numbers[0], sign('−'), numbers[1])), sum.node);
  return {
    ...frame,
    step() {},
    count(i, n, at) {
      things[i].classList.add(at ? 'counted' : 'gone');
      if (at && n === total - away) sum.show(n);
    },
  };
}
