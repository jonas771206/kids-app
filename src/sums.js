// The puzzles with a sum: put together, and take away. Everything shows at once, and the child picks the answer from three numbers.
import { el, icon } from './dom.js';
import { ROWS } from './counting.js';
import { block, picture, showFrame, tappable } from './frame.js';

// onNumber(n) is a tap on a number that is already there, to hear it.
function showSum(root, { puzzle: { thing, parts, options, right }, onPick, onNumber, ...rest }, sign, taken) {
  const groups = parts.map(n => Array.from({ length: n }, () => el('span', { class: 'thing counted' }, picture(thing))));
  const numbers = parts.map(n => tappable({ class: 'number glossy small', 'aria-label': `Hear ${n}` }, [String(n)], () => onNumber(n), rest));
  const signs = [sign, 'equals'].map(name => el('span', { class: 'sign' }, icon(name)));
  const answer = block('hole');
  // The sum in the order in which it is said.
  const said = [numbers[0], signs[0], numbers[1], signs[1], answer];
  const part = (list, i) => {
    let used = 0;
    return el('div', { class: 'part' }, el('div', { class: 'rows' }, ...ROWS[parts[i]].map(k => el('div', {}, ...list.slice(used, used += k)))), numbers[i]);
  };
  const picks = options.map((n, i) => tappable({ class: 'number glossy pick', 'aria-label': String(n) }, [String(n)], () => onPick(i), rest));
  const across = parts.reduce((sum, n) => sum + Math.max(...ROWS[n]), 0);

  const frame = showFrame(root, rest, el('div', { class: 'work sum-work', style: `--across:${across}; --down:${Math.max(...parts.map(n => ROWS[n].length))}` },
    el('div', { class: 'line' }, part(groups[0], 0), signs[0], part(groups[1], 1), el('div', { class: 'equal' }, signs[1], answer)),
    el('div', { class: 'picks' }, ...picks)));
  const left = taken ? groups[0].slice(0, parts[0] - parts[1]) : groups.flat(); // the things that make the answer
  const show = () => { if (taken) for (const t of [...groups[0].slice(left.length), ...groups[1]]) t.classList.replace('counted', 'gone'); };
  return {
    ...frame,
    size: left.length,
    say(i) { said.forEach((node, n) => node.classList.toggle('said', n === i)); },
    count(i) { show(); left.forEach((t, n) => t.classList.toggle('said', n === i)); },
    solve() {
      show();
      answer.textContent = options[right];
      answer.classList.remove('hole');
      picks[right].classList.add('right');
      frame.finish();
    },
  };
}

export const showAdd = (root, props) => showSum(root, props, 'plus', false);
export const showTake = (root, props) => showSum(root, props, 'minus', true); // the things that go away fade
