import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWords, soundsFor } from '../src/words.js';

const HEAD = 'word,set,letters,stops,picture\n';

test('reads a word', () => {
  const [w] = parseWords(HEAD + 'cat,a1,c=k-a-t,ca cat,cat.webp');
  assert.equal(w.word, 'cat');
  assert.equal(w.set, 'a1');
  assert.equal(w.picture, 'cat.webp');
  assert.deepEqual(w.parts, [{ text: 'c', sound: 'k' }, { text: 'a', sound: 'a' }, { text: 't', sound: 't' }]);
  assert.deepEqual(soundsFor(w), ['letters/k.mp3', 'letters/a.mp3', 'letters/t.mp3', 'stops/ca.mp3', 'words/cat.mp3']);
});

test('two letters can share one dot', () => {
  const [w] = parseWords(HEAD + 'boy,x1,b-oy,boy,');
  assert.equal(w.parts.length, 2);
  assert.equal(w.picture, null);
  assert.deepEqual(soundsFor(w), ['letters/b.mp3', 'letters/oy.mp3', 'words/boy.mp3']);
});

test('reads a file saved by a spreadsheet, with Windows line ends and a blank last line', () =>
  assert.equal(parseWords((HEAD + 'bug,u1,b-u-g,bu bug,\n\n').replaceAll('\n', '\r\n')).length, 1));

test('refuses letters that do not spell the word', () =>
  assert.throws(() => parseWords(HEAD + 'bug,u1,b-a-g,bu bug,'), /bug.*letters/));

test('refuses the wrong number of stops', () =>
  assert.throws(() => parseWords(HEAD + 'bug,u1,b-u-g,bug,'), /bug.*stops/));

test('refuses stops that do not match the letters', () =>
  assert.throws(() => parseWords(HEAD + 'bug,u1,b-u-g,ba bug,'), /bug.*stops/));

test('refuses a repeated word', () =>
  assert.throws(() => parseWords(HEAD + 'bug,u1,b-u-g,bu bug,\nbug,u1,b-u-g,bu bug,'), /bug.*twice/));
