import test from 'node:test';
import assert from 'node:assert/strict';
import { createPuzzles } from '../src/puzzles.js';

const counting = {
  things: ['bug', 'hen', 'pig', 'cup', 'hat', 'bun', 'crab', 'jet'],
  scenes: { bug: 'meadow', hen: 'meadow', pig: 'meadow', cup: 'picnic', hat: 'picnic', bun: 'picnic', crab: 'beach', jet: 'sky' },
};
// Chance plays a part, so each rule is checked on many rounds.
const rounds = kind => { const puzzles = createPuzzles(counting); return Array.from({ length: 200 }, () => puzzles[kind]()); };
const climbs = list => list.every((n, i) => !i || n >= list[i - 1]);

test('more: two unlike groups of 1 to 6 in one scene, from a clear difference to a small one', () => {
  const sides = new Set();
  for (const round of rounds('more')) {
    assert.equal(round.length, 6);
    for (const { totals, things, scene, right } of round) {
      assert.ok(totals.every(n => n >= 1 && n <= 6));
      assert.ok(totals[right] > totals[1 - right]);
      assert.notEqual(things[0], things[1]);
      assert.ok(things.every(t => counting.scenes[t] === scene));
      sides.add(right);
    }
    assert.ok(climbs(round.map(p => -Math.abs(p.totals[0] - p.totals[1]))));
  }
  assert.equal(sides.size, 2);
});

test('add: two groups of 1 to 5, with six different sums from small to large', () => {
  for (const round of rounds('add')) {
    const sums = round.map(({ parts: [a, b] }) => { assert.ok(Math.min(a, b) >= 1 && Math.max(a, b) <= 5); return a + b; });
    assert.equal(new Set(sums).size, 6);
    assert.ok(climbs(sums));
  }
});

test('take: takes 1 to 5 away from up to 10, and something is always left', () => {
  for (const round of rounds('take')) {
    for (const { total, away } of round) assert.ok(total <= 10 && away >= 1 && away <= 5 && total - away >= 1);
    assert.ok(climbs(round.map(p => p.total)));
  }
});

test('next: only one choice continues the row, whatever repeats in it', () => {
  for (const round of rounds('next')) {
    assert.equal(round.length, 6);
    for (const { row, choices, right, scene } of round) {
      assert.equal(new Set(choices).size, choices.length);
      assert.ok(row.every(t => choices.includes(t)) && choices.every(t => row.includes(t)));
      assert.ok(row.every(t => counting.scenes[t] === scene));
      // Every repeat of 2 or 3 that is seen at least once in full, with more after it, must agree on the answer.
      const answers = [2, 3].filter(n => row.every((t, i) => i < n || t === row[i - n])).map(n => row[row.length - n]);
      assert.deepEqual([...new Set(answers)], [choices[right]], row.join(' '));
    }
  }
});

test('long: one bar is always clearly longer, on top or below', () => {
  const places = new Set();
  for (const round of rounds('long')) {
    assert.equal(round.length, 6);
    for (const { lengths, colors, right } of round) {
      assert.ok(Math.max(...lengths) <= 100 && Math.min(...lengths) >= 20);
      assert.ok(lengths[right] - lengths[1 - right] >= 12);
      assert.notEqual(colors[0], colors[1]);
      places.add(right);
    }
  }
  assert.equal(places.size, 2);
});
