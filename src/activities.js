// The five math activities after counting: what each one asks, says and shows.
// open() puts a puzzle on the screen, and returns the screen and the rules that guide the child through it.
import { bar, showLong, showMore, showNext } from './choices.js';
import { createChoosing } from './choosing.js';
import { numberSound, thingPicture } from './counting.js';
import { el } from './dom.js';
import { createPuzzles } from './puzzles.js';
import { createSteps } from './steps.js';
import { showAdd, showTake } from './sums.js';

const PAUSE = 350; // ms between two things that are said
const pause = () => new Promise(done => setTimeout(done, PAUSE));
const voice = line => `voice/${line}.mp3`;
const wordSound = thing => `words/${thing}.mp3`;

export function createActivities({ root, speaker, settling, counting }) {
  const puzzles = createPuzzles(counting);
  const number = n => numberSound(counting.numbers[n - 1]);
  const sayNumber = n => speaker.play(number(n));
  const sayLine = line => speaker.play(voice(line));
  const numbers = counting.numbers.map(numberSound);

  // One answer to pick. reward(screen) is what happens after the right one, help(screen) after another.
  const choose = (show, line, { reward, help }) => (puzzle, frame) => {
    let rules;
    const ask = () => sayLine(line);
    const screen = show(root, { ...frame, puzzle, speaker, settling, onPick: i => rules.touch(i) });
    rules = createChoosing({
      right: puzzle.right, first: frame.position === 0, ask,
      help: () => (help ? help(screen, puzzle) : ask()),
      onRight: () => { screen.solve(); reward(screen, puzzle); },
    });
    return { screen, rules };
  };

  // Things to tap and count. finish(screen) is what happens after the last one.
  const count = (show, steps, finish) => (puzzle, frame) => {
    let rules;
    const screen = show(root, { ...frame, puzzle, speaker, settling, onThing: i => rules.touch(i) });
    rules = createSteps({
      steps: steps(puzzle), first: frame.position === 0, sayNumber, sayLine,
      onCount: screen.count, onStep: screen.step,
      onDone: () => finish(screen, puzzle),
    });
    return { screen, rules };
  };

  // The number is on the screen since the last tap. Now it is said on its own.
  async function total(screen, n) {
    await pause();
    if (screen.gone()) return;
    screen.finish();
    sayNumber(n);
  }

  return {
    more: {
      name: 'Which has more?',
      make: puzzles.more,
      sounds: () => [voice('more'), ...numbers],
      open: choose(showMore, 'more', {
        reward: (screen, { totals, right }) => sayNumber(totals[right]),
        async help(screen, { totals }) {
          screen.clear();
          for (const side of [0, 1]) {
            for (let n = 1; n <= totals[side]; n++) {
              screen.count(side, n - 1);
              await sayNumber(n);
              if (screen.gone()) return;
            }
            screen.showNumber(side);
            await pause();
            if (screen.gone()) return;
          }
        },
      }),
      prize: ({ things, right }) => ({ name: things[right], picture: thingPicture(things[right]), sound: wordSound(things[right]) }),
    },
    add: {
      name: 'Put together',
      make: puzzles.add,
      sounds: () => [voice('count'), ...numbers],
      open: count(showAdd, ({ parts: [a, b] }) => [{ may: i => i < a, need: a, line: 'count' }, { may: i => i >= a, need: b, line: 'count' }], async (screen, puzzle) => {
        await pause();
        for (let n = 1; n <= puzzle.total; n++) { // all of them together
          if (screen.gone()) return;
          screen.say(n - 1);
          await sayNumber(n);
        }
        screen.say(-1);
        await total(screen, puzzle.total);
      }),
      prize: ({ parts: [a, b], total }) => ({ name: `${a}+${b}=${total}`, sound: number(total) }),
    },
    take: {
      name: 'Take away',
      make: puzzles.take,
      sounds: list => [...list.map(p => voice(`take${counting.numbers[p.away - 1]}`)), voice('left'), ...numbers],
      open: count(showTake, ({ total, away }) => [
        { may: () => true, need: away, line: `take${counting.numbers[away - 1]}`, always: true },
        { may: () => true, need: total - away, line: 'left', always: true },
      ], (screen, puzzle) => total(screen, puzzle.total - puzzle.away)),
      prize: ({ total, away }) => ({ name: `${total}−${away}=${total - away}`, sound: number(total - away) }),
    },
    next: {
      name: 'What comes next?',
      make: puzzles.next,
      sounds: list => [voice('next'), ...new Set(list.flatMap(p => p.row.map(wordSound)))],
      open: choose(showNext, 'next', {
        // Says the whole row, so that the repeating can be heard too.
        async reward(screen, { row, choices, right }) {
          for (const [i, thing] of [...row, choices[right]].entries()) {
            screen.say(i);
            await speaker.play(wordSound(thing));
            if (screen.gone()) return;
          }
          screen.say(-1);
        },
      }),
      prize: ({ choices, right }) => ({ name: choices[right], picture: thingPicture(choices[right]), sound: wordSound(choices[right]) }),
    },
    long: {
      name: 'Which is longer?',
      make: puzzles.long,
      sounds: () => [voice('long'), voice('longer')],
      open: choose(showLong, 'long', { reward: () => sayLine('longer') }),
      prize: ({ lengths, colors, right }) => ({ name: 'The longer bar', show: el('span', bar(lengths[right], colors[right])), sound: voice('longer') }),
    },
  };
}
