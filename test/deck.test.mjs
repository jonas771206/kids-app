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
