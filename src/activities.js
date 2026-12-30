// The five math activities after counting: what each one asks, says and shows.
// open() puts a puzzle on the screen, and returns the screen and the rules that guide the child through it.
import { bar, showLong, showMore, showNext } from './choices.js';
import { createChoosing } from './choosing.js';
import { numberSound, thingPicture } from './counting.js';
import { el } from './dom.js';
import { createPuzzles } from './puzzles.js';
import { showAdd, showTake } from './sums.js';

const PAUSE = 350; // ms between two things that are said
const pause = () => new Promise(done => setTimeout(done, PAUSE));
const voice = line => `voice/${line}.mp3`;
const wordSound = thing => `words/${thing}.mp3`;

export function createActivities({ root, speaker, settling, counting }) {
  const puzzles = createPuzzles(counting);
  const number = n => numberSound(counting.numbers[n - 1]);
  const numbers = counting.numbers.map(numberSound);

  // Says sounds one after another, showing each as it is said. Ends early, with false, when the child leaves or another sound takes over.
  async function sayAll(screen, sounds, show = () => {}) {
    for (const [i, sound] of sounds.entries()) {
      show(i);
      if (await speaker.play(sound) === 'stopped' || screen.gone()) return false;
    }
    show(-1);
    return true;
  }
  const countTo = n => numbers.slice(0, n);

  // ask, help and reward say what they have to through the screen. Without help, the question is asked again.
  const choose = (show, { ask, help = ask, reward }) => (puzzle, frame) => {
    let rules;
    const screen = show(root, {
      ...frame, puzzle, speaker, settling,
      onPick: i => rules.touch(i),
      onNumber: n => rules.hear(() => { screen.say(-1); speaker.play(number(n)); }),
    });
    rules = createChoosing({
      right: puzzle.right,
      ask: () => ask(screen, puzzle),
      help: () => help(screen, puzzle),
      onRight: () => { screen.solve(); reward(screen, puzzle); },
    });
    return { screen, rules };
  };
  const question = (screen, { ask }) => sayAll(screen, [voice(ask)]);

  // A sum is asked as "one, plus, two, equals". After a wrong pick, the voice counts the things that make the answer.
  const sum = (show, sign, id, name) => {
    const asked = ({ parts: [a, b] }) => [number(a), voice(sign), number(b), voice('equals')];
    const answer = p => p.options[p.right];
    return {
      name,
      make: puzzles[id],
      sounds: () => [voice(sign), voice('equals'), ...numbers],
      open: choose(show, {
        ask: (screen, puzzle) => sayAll(screen, asked(puzzle), screen.say),
        help: screen => sayAll(screen, countTo(screen.size), screen.count),
        reward: (screen, puzzle) => sayAll(screen, [...asked(puzzle), number(answer(puzzle))], screen.say),
      }),
      prize: p => ({ name: `${p.parts.join(sign === 'plus' ? '+' : '−')}=${answer(p)}`, sound: number(answer(p)) }),
    };
  };

  return {
    more: {
      name: 'More or less?',
      make: puzzles.more,
      sounds: () => [voice('more'), voice('less'), ...numbers],
      open: choose(showMore, {
        ask: question,
        async help(screen, puzzle) {
          screen.clear();
          for (const side of [0, 1]) {
            if (!await sayAll(screen, countTo(puzzle.totals[side]), i => { if (i >= 0) screen.count(side, i); })) return;
            screen.showNumber(side);
            await pause();
            if (screen.gone()) return;
          }
          await question(screen, puzzle); // it could be either of two
        },
        reward: (screen, { totals, right }) => sayAll(screen, [number(totals[right])]),
      }),
      prize: ({ things, right }) => ({ name: things[right], picture: thingPicture(things[right]), sound: wordSound(things[right]) }),
    },
    add: sum(showAdd, 'plus', 'add', 'Put together'),
    take: sum(showTake, 'minus', 'take', 'Take away'),
    next: {
      name: 'What comes next?',
      make: puzzles.next,
      sounds: list => [voice('next'), ...new Set(list.flatMap(p => p.row.map(wordSound)))],
      open: choose(showNext, {
        ask: screen => sayAll(screen, [voice('next')]),
        // Says the whole row, so that the repeating can be heard too.
        reward: (screen, { row, choices, right }) => sayAll(screen, [...row, choices[right]].map(wordSound), screen.say),
      }),
      prize: ({ choices, right }) => ({ name: choices[right], picture: thingPicture(choices[right]), sound: wordSound(choices[right]) }),
    },
    long: {
      name: 'Longer or shorter?',
      make: puzzles.long,
      sounds: () => ['long', 'longer', 'short', 'shorter'].map(voice),
      open: choose(showLong, { ask: question, reward: (screen, { ask }) => sayAll(screen, [voice(`${ask}er`)]) }),
      prize: ({ lengths, colors, right, ask }) => ({ name: `The ${ask}er bar`, show: el('span', bar(lengths[right], colors[right])), sound: voice(`${ask}er`) }),
    },
  };
}
