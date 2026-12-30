import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { parseWords, soundsFor } from '../src/words.js';

const HEAD = 'word,letters,stops,picture\n';

test('reads a word', () => {
  const [w] = parseWords(HEAD + 'cat,c=k-a-t,ca cat,cat.webp');
  assert.equal(w.word, 'cat');
  assert.equal(w.picture, 'cat.webp');
  assert.deepEqual(w.parts, [{ text: 'c', sound: 'k' }, { text: 'a', sound: 'a' }, { text: 't', sound: 't' }]);
  assert.deepEqual(soundsFor(w), ['letters/k.mp3', 'letters/a.mp3', 'letters/t.mp3', 'stops/ca.mp3', 'words/cat.mp3']);
});

test('a four-letter word has three stops, and may start with two consonants', () => {
  const [w] = parseWords(HEAD + 'flag,f-l-a-g,fl fla flag,');
  assert.deepEqual(soundsFor(w).slice(4), ['stops/fl.mp3', 'stops/fla.mp3', 'words/flag.mp3']);
});

test('two letters can share one dot', () => {
  const [w] = parseWords(HEAD + 'boy,b-oy,boy,');
  assert.equal(w.parts.length, 2);
  assert.equal(w.picture, null);
  assert.deepEqual(soundsFor(w), ['letters/b.mp3', 'letters/oy.mp3', 'words/boy.mp3']);
});

test('reads a file saved by a spreadsheet, with Windows line ends and a blank last line', () =>
  assert.equal(parseWords((HEAD + 'bug,b-u-g,bu bug,\n\n').replaceAll('\n', '\r\n')).length, 1));

test('refuses letters that do not spell the word', () =>
  assert.throws(() => parseWords(HEAD + 'bug,b-a-g,bu bug,'), /bug.*letters/));

test('refuses the wrong number of stops', () =>
  assert.throws(() => parseWords(HEAD + 'bug,b-u-g,bug,'), /bug.*stops/));

test('refuses stops that do not match the letters', () =>
  assert.throws(() => parseWords(HEAD + 'bug,b-u-g,ba bug,'), /bug.*stops/));

test('refuses a repeated word', () =>
  assert.throws(() => parseWords(HEAD + 'bug,b-u-g,bu bug,\nbug,b-u-g,bu bug,'), /bug.*twice/));

test('every picture in the app belongs to its word, and is small enough to load fast', async () => {
  const words = parseWords(await readFile(new URL('../data/words.csv', import.meta.url), 'utf8'));
  const folder = new URL('../assets/pictures/', import.meta.url);
  const pictured = words.filter(w => w.picture);
  assert.deepEqual(pictured.map(w => w.picture), pictured.map(w => `${w.word}.webp`));
  assert.deepEqual((await readdir(folder)).sort(), pictured.map(w => w.picture).sort());
  for (const w of pictured) assert.ok((await stat(new URL(w.picture, folder))).size < 100_000, w.word);
});

test('every thing to count is a word, because "What comes next?" says its name', async () => {
  const read = file => readFile(new URL(`../data/${file}`, import.meta.url), 'utf8');
  const words = new Set(parseWords(await read('words.csv')).map(w => w.word));
  assert.deepEqual(JSON.parse(await read('counting.json')).things.filter(t => !words.has(t)), []);
});
