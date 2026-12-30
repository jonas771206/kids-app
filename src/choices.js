// The puzzles where the child picks one answer: which has more, what comes next, which is longer.
import { el } from './dom.js';
import { ROWS } from './counting.js';
import { block, picture, showFrame } from './frame.js';
import { answerTouch } from './touch.js';

const tappable = (props, content, act, { speaker, settling }) => answerTouch(el('button', props, ...content), act, { ready: speaker.ready, busy: settling });

export function showMore(root, { puzzle: { totals, things, right }, onPick, ...rest }) {
  const things_ = totals.map((n, side) => Array.from({ length: n }, () => el('span', { class: 'thing' }, picture(things[side]))));
  const numbers = totals.map(() => block('small'));
  const across = Math.max(...totals.map(n => Math.max(...ROWS[n])));
  const down = Math.max(...totals.map(n => ROWS[n].length));
  const sides = totals.map((n, side) => {
    let used = 0;
    return tappable({ class: 'side', 'aria-label': things[side] },
      [el('span', { class: 'rows' }, ...ROWS[n].map(k => el('span', {}, ...things_[side].slice(used, used += k)))), numbers[side]], () => onPick(side), rest);
  });
  const frame = showFrame(root, rest, el('div', { class: 'work', style: `--across:${across}; --down:${down}` }, ...sides));
  return {
    ...frame,
    count(side, i) { things_[side][i].classList.add('counted'); },
    showNumber(side) { numbers[side].textContent = totals[side]; },
    clear() {
      for (const t of things_.flat()) t.classList.remove('counted');
      for (const n of numbers) n.textContent = '';
    },
    solve() {
      for (const t of things_.flat()) t.classList.add('counted');
      totals.forEach((n, side) => { numbers[side].textContent = n; });
      sides[right].classList.add('right');
      frame.finish();
    },
  };
}

export function showNext(root, { puzzle: { row, choices, right }, onPick, ...rest }) {
  const hole = el('span', { class: 'hole' });
  const shown = [...row.map(t => el('span', { class: 'thing counted' }, picture(t))), hole];
  const picks = choices.map((t, i) => tappable({ class: 'thing counted', 'aria-label': t }, [picture(t)], () => onPick(i), rest));
  const frame = showFrame(root, rest, el('div', { class: 'work', style: `--long:${shown.length}` }, el('div', { class: 'row' }, ...shown), el('div', { class: 'picks' }, ...picks)));
  return {
    ...frame,
    solve() {
      hole.className = 'thing counted';
      hole.append(picture(choices[right]));
      frame.finish();
    },
    say(i) { shown.forEach((t, n) => t.classList.toggle('said', n === i)); },
  };
}

export const bar = (length, color) => ({ class: 'bar', style: `--length:${length}%; --color:${color}` });

export function showLong(root, { puzzle: { lengths, colors, right }, onPick, ...rest }) {
  const bars = lengths.map((length, i) => tappable({ ...bar(length, colors[i]), 'aria-label': i ? 'Bottom bar' : 'Top bar' }, [], () => onPick(i), rest));
  const frame = showFrame(root, rest, el('div', { class: 'work' }, ...bars));
  return { ...frame, solve() { bars[right].classList.add('right'); frame.finish(); } };
}
