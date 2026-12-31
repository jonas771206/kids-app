// Makes the six puzzles of a round for each math activity, from easy to hard. No screen code.
import { createDeck } from './deck.js';

const ROUND = 6;
const BIGGEST = 6; // the most things in a group to compare
const PART = 5;    // the most things to add or take away at once
const SUMS = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const PATTERNS = ['ab', 'ab', 'aab', 'abb', 'abc', 'abc'];
const GAPS = [50, 42, 35, 28, 20, 14]; // how much longer the longer bar is, in parts of 100
const COLORS = ['#e23d2f', '#1f7ae0', '#ffd23f', '#4fae3a', '#8a5bd6', '#ff8f3a'];

const between = (low, high) => low + Math.floor(Math.random() * (high - low + 1));
const ascending = list => list.sort((a, b) => a - b);

export function createPuzzles({ things, scenes }) {
  const all = createDeck(things);
  const sums = { add: createDeck(SUMS), take: createDeck(SUMS) };
  const colors = createDeck(COLORS);
  // Which of two questions each puzzle asks: by chance, but each three times in a round.
  const questions = (one, other) => createDeck([one, one, one, other, other, other]).deal(ROUND);
  // The right number and two near it, in any order.
  function answers(n) {
    const near = createDeck([1, 2, 3].flatMap(d => [n - d, n + d]).filter(x => x >= 1 && x <= 10)).deal(2);
    const options = createDeck([n, ...near]).deal(3);
    return { options, right: options.indexOf(n) };
  }
  const pairs = createDeck(Array.from({ length: BIGGEST }, (_, i) => Array.from({ length: i }, (_, j) => [j + 1, i + 1])).flat());
  // The scenes with enough different things to put side by side.
  const places = [...new Set(Object.values(scenes))].map(scene => ({ scene, things: things.filter(t => scenes[t] === scene) }))
    .filter(p => p.things.length >= 3).map(p => ({ scene: p.scene, deck: createDeck(p.things) }));
  const together = (i, count) => { const { scene, deck } = places[i % places.length]; return { scene, things: deck.deal(count) }; };
  const single = () => all.deal(ROUND).map(thing => ({ thing, scene: scenes[thing] }));

  return {
    // Which group has more, or less?
    more() {
      const asks = questions('more', 'less');
      return pairs.deal(ROUND).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).map(([small, big], i) => {
        const right = between(0, 1);
        const totals = (asks[i] === 'more') === (right === 1) ? [small, big] : [big, small];
        return { ask: asks[i], right, totals, ...together(i, 2) };
      });
    },
    // Two groups together
    add() {
      const kinds = single();
      return ascending(sums.add.deal(ROUND)).map((total, i) => {
        const first = between(Math.max(1, total - PART), Math.min(PART, total - 1));
        return { ...kinds[i], parts: [first, total - first], ...answers(total) };
      });
    },
    // Some go away
    take() {
      const kinds = single();
      return ascending(sums.take.deal(ROUND)).map((total, i) => {
        const away = between(1, Math.min(PART, total - 1));
        return { ...kinds[i], parts: [total, away], ...answers(total - away) };
      });
    },
    // What comes next in the row? It always shows the repeating part once in full, and at least two things after it.
    next: () => PATTERNS.map((pattern, i) => {
      const { scene, things } = together(i, new Set(pattern).size);
      const at = n => things['abc'.indexOf(pattern[n % pattern.length])];
      const row = Array.from({ length: pattern.length + between(2, 3) }, (_, n) => at(n));
      const choices = createDeck(things).deal(things.length);
      return { scene, row, choices, right: choices.indexOf(at(row.length)) };
    }),
    // Which bar is longer, or shorter?
    long() {
      const asks = questions('long', 'short');
      return GAPS.map((gap, i) => {
        const longer = between(80, 96), right = between(0, 1);
        const lengths = (asks[i] === 'long') === (right === 1) ? [longer - gap, longer] : [longer, longer - gap];
        return { ask: asks[i], scene: 'picnic', right, colors: colors.deal(2), lengths };
      });
    },
  };
}
