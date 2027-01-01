import test from 'node:test';
import assert from 'node:assert/strict';
import { createDeck } from '../src/deck.js';

const LIBRARY = Array.from({ length: 60 }, (_, i) => `word${i}`);

test('deals six different words from the whole library', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const six = createDeck(LIBRARY).deal(6);
    assert.equal(new Set(six).size, 6);
    for (const w of six) seen.add(w);
  }
  assert.equal(seen.size, 60);
});

test('every word has its turn before any comes back', () => {
  const deck = createDeck(LIBRARY);
  for (let time = 0; time < 3; time++) {
    const dealt = Array.from({ length: 10 }, () => deck.deal(6)).flat();
    assert.deepEqual(dealt.sort(), [...LIBRARY].sort());
  }
});

test('the order changes', () => {
  assert.notDeepEqual(createDeck(LIBRARY).deal(60), createDeck(LIBRARY).deal(60));
});

test('still deals full rounds when the words do not divide evenly, and copes with a tiny library', () => {
  const deck = createDeck(LIBRARY.slice(0, 8));
  for (let i = 0; i < 5; i++) assert.equal(new Set(deck.deal(6)).size, 6);
  assert.deepEqual(createDeck(['bug']).deal(6), ['bug']);
});

test('changing which words are allowed never brings one back too soon', () => {
  const short = w => Number(w.slice(4)) < 30;
  for (let time = 0; time < 20; time++) {
    const deck = createDeck(LIBRARY);
    const first = deck.deal(6, short);
    assert.ok(first.every(short));
    const rest = Array.from({ length: 9 }, () => deck.deal(6)).flat();
    assert.deepEqual([...first, ...rest].sort(), [...LIBRARY].sort());
  }
});

test('after many short rounds, the longer words come mixed in and not all at once', () => {
  const short = w => Number(w.slice(4)) < 30;
  const deck = createDeck(LIBRARY);
  for (let i = 0; i < 6; i++) deck.deal(6, short); // the short words have just been shuffled again
  assert.ok(Array.from({ length: 5 }, () => deck.deal(6)).flat().some(short));
});

test('a list that does not divide evenly still gives every one its turn first, and repeats as little as it can', () => {
  // How many of six have to come back, when the list is this short: 11 things to count, 10 totals, 9 sums, 15 pairs, 144 or 221 words.
  for (const [size, fewest] of [[11, 1], [10, 2], [9, 3], [15, 0], [144, 0], [221, 0]]) {
    const list = Array.from({ length: size }, (_, i) => i);
    for (let time = 0; time < 20; time++) {
      const deck = createDeck(list);
      const rounds = Array.from({ length: Math.ceil(size / 6) * 3 }, () => deck.deal(6));
      assert.equal(new Set(rounds.slice(0, Math.ceil(size / 6)).flat()).size, size, `all ${size} have had a turn`);
      for (const [i, round] of rounds.entries()) {
        assert.equal(new Set(round).size, 6);
        if (i) assert.equal(round.filter(x => rounds[i - 1].includes(x)).length, fewest, `of ${size}, in round ${i + 1}`);
      }
    }
  }
});

test('the partners keep changing, also when a round is half of the list', () => {
  for (const size of [4, 5, 6]) { // picnic things, meadow things and colors, two at a time
    const deck = createDeck(Array.from({ length: size }, (_, i) => i));
    const pairs = new Set(Array.from({ length: 400 }, () => deck.deal(2).sort().join()));
    assert.equal(pairs.size, size * (size - 1) / 2, `every pair of ${size} comes up`);
  }
});
