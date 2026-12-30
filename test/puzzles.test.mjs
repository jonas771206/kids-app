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

// Three answers, one of them right, and no two the same.
function options({ options, right }, answer) {
  assert.equal(options.length, 3);
  assert.equal(new Set(options).size, 3);
  assert.equal(options[right], answer);
  assert.ok(options.every(n => n >= 1 && n <= 10 && Math.abs(n - answer) <= 3), `${options} for ${answer}`);
}
const both = (round, one, other) => assert.deepEqual(round.map(p => p.ask).sort(), [one, one, one, other, other, other].sort());

test('more: two unlike groups of 1 to 6 in one scene, asking for more or for less', () => {
  const seen = new Set();
  for (const round of rounds('more')) {
    both(round, 'more', 'less');
    for (const { totals, things, scene, right, ask } of round) {
      assert.ok(totals.every(n => n >= 1 && n <= 6));
      assert.ok(ask === 'more' ? totals[right] > totals[1 - right] : totals[right] < totals[1 - right]);
      assert.notEqual(things[0], things[1]);
      assert.ok(things.every(t => counting.scenes[t] === scene));
      seen.add(ask + right);
    }
    assert.ok(climbs(round.map(p => -Math.abs(p.totals[0] - p.totals[1]))));
  }
  assert.equal(seen.size, 4);
});

test('add: two groups of 1 to 5, with six different sums from small to large, and three answers', () => {
  const places = new Set();
  for (const round of rounds('add')) {
    const sums = round.map(p => {
      const [a, b] = p.parts;
      assert.ok(Math.min(a, b) >= 1 && Math.max(a, b) <= 5);
      options(p, a + b);
      places.add(p.right);
      return a + b;
    });
    assert.equal(new Set(sums).size, 6);
    assert.ok(climbs(sums));
  }
  assert.equal(places.size, 3);
});

test('take: takes 1 to 5 away from up to 10, something is always left, and three answers', () => {
  for (const round of rounds('take')) {
    for (const p of round) {
      const [total, away] = p.parts;
      assert.ok(total <= 10 && away >= 1 && away <= 5 && total - away >= 1);
      options(p, total - away);
    }
    assert.ok(climbs(round.map(p => p.parts[0])));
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

test('long: one bar is always clearly longer, on top or below, asking for the longer or the shorter', () => {
  const seen = new Set();
  for (const round of rounds('long')) {
    both(round, 'long', 'short');
    for (const { lengths, colors, right, ask } of round) {
      assert.ok(Math.max(...lengths) <= 100 && Math.min(...lengths) >= 20);
      assert.ok((lengths[right] - lengths[1 - right]) * (ask === 'long' ? 1 : -1) >= 12);
      assert.notEqual(colors[0], colors[1]);
      seen.add(ask + right);
    }
  }
  assert.equal(seen.size, 4);
});
