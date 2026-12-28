import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from '../scripts/build.mjs';

const HEAD = 'word,letters,stops,picture\n';
const hash = s => createHash('sha256').update(s).digest('hex');
const BUG = ['letters/b.mp3', 'letters/u.mp3', 'letters/g.mp3', 'stops/bu.mp3', 'words/bug.mp3'];

// A tiny project with one word. Each sound's content is its own path.
async function project(t, { rows = 'bug,b-u-g,bu bug,bug.webp', sounds = BUG } = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'kids-app-'));
  t.after(() => rm(root, { recursive: true }));
  const put = async (file, text) => {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), text);
  };
  await put('data/words.csv', HEAD + rows);
  await put('data/approved-sounds.json', JSON.stringify(Object.fromEntries(sounds.map(s => [s, hash(s)]))));
  for (const s of sounds) await put('assets/sounds/' + s, s);
  await put('assets/pictures/bug.webp', 'picture');
  await put('src/index.html', '<!doctype html>');
  return { root, put, run: options => build({ root, out: path.join(root, 'dist'), ...options }) };
}

test('writes the words and version, and only the files that are used', async t => {
  const p = await project(t);
  await p.put('assets/sounds/words/unused.mp3', 'x');
  const { version, files } = await p.run();
  const json = JSON.parse(await readFile(path.join(p.root, 'dist/words.json'), 'utf8'));
  assert.equal(json.version, version);
  assert.equal(json.words[0].word, 'bug');
  assert.ok(files.includes('sounds/stops/bu.mp3') && files.includes('pictures/bug.webp') && files.includes('index.html'));
  assert.ok(!files.some(f => f.includes('unused')));
});

test('refuses a missing sound', async t => {
  const p = await project(t);
  await rm(path.join(p.root, 'assets/sounds/stops/bu.mp3'));
  await assert.rejects(p.run(), /missing.*stops\/bu\.mp3/);
});

test('refuses a sound that changed after it was approved', async t => {
  const p = await project(t);
  await p.put('assets/sounds/words/bug.mp3', 'another recording');
  await assert.rejects(p.run(), /not approved.*words\/bug\.mp3/);
});

test('refuses a thing to count that has no scene behind it', async t => {
  const p = await project(t, { sounds: [...BUG, 'numbers/one.mp3'] });
  const counting = scenes => p.put('data/counting.json', JSON.stringify({ numbers: ['one'], things: ['bug'], scenes }));
  await p.put('assets/scenes/meadow.webp', 'scene');
  for (const scenes of [undefined, {}, { bug: 'moon' }]) {
    await counting(scenes);
    await assert.rejects(p.run(), /missing scene behind: bug/);
  }
  await counting({ bug: 'meadow' });
  assert.ok((await p.run()).files.includes('scenes/meadow.webp'));
});

test('lists every problem at once', async t => {
  const p = await project(t);
  await rm(path.join(p.root, 'assets/sounds/stops/bu.mp3'));
  await p.put('assets/sounds/words/bug.mp3', 'another recording');
  await assert.rejects(p.run(), e => /bu\.mp3/.test(e.message) && /bug\.mp3/.test(e.message));
});

test('a draft leaves out words that lack a sound and keeps unapproved ones', async t => {
  const p = await project(t, { rows: 'bug,b-u-g,bu bug,bug.webp\nbut,b-u-t,bu but,' });
  await p.put('assets/sounds/words/bug.mp3', 'another recording');
  const { warnings } = await p.run({ draft: true });
  const json = JSON.parse(await readFile(path.join(p.root, 'dist/words.json'), 'utf8'));
  assert.equal(json.draft, true);
  assert.deepEqual(json.words.map(w => w.word), ['bug']);
  assert.ok(warnings.length >= 2);
});

test('accepts a word without a picture', async t => {
  const p = await project(t, { rows: 'bug,b-u-g,bu bug,' });
  await p.run();
});

test('refuses a named picture that is absent', async t => {
  const p = await project(t, { rows: 'bug,b-u-g,bu bug,other.webp' });
  await assert.rejects(p.run(), /missing.*other\.webp/);
});

test('the version changes only when a file changes', async t => {
  const p = await project(t);
  const a = (await p.run()).version;
  assert.equal((await p.run()).version, a);
  await p.put('src/index.html', '<!doctype html><p>');
  assert.notEqual((await p.run()).version, a);
});

const COUNTING = JSON.stringify({ numbers: ['one'], things: ['hen'] });

test('refuses counting without its sound, its approval or its picture', async t => {
  const p = await project(t);
  await p.put('data/counting.json', COUNTING);
  await assert.rejects(p.run(), e => /missing sound: numbers\/one\.mp3/.test(e.message) && /missing picture: hen\.webp/.test(e.message));
  await p.put('assets/sounds/numbers/one.mp3', 'one');
  await assert.rejects(p.run(), /not approved.*numbers\/one\.mp3/);
});

test('takes counting in, and a draft without number sounds leaves it out', async t => {
  const p = await project(t);
  const list = async () => JSON.parse(await readFile(path.join(p.root, 'dist/words.json'), 'utf8')).counting;
  await p.put('data/counting.json', COUNTING);
  await p.run({ draft: true });
  assert.equal(await list(), null);
  await p.put('assets/sounds/numbers/one.mp3', 'one');
  await p.put('assets/pictures/hen.webp', 'picture');
  const { files } = await p.run({ draft: true });
  assert.deepEqual(await list(), JSON.parse(COUNTING));
  assert.ok(files.includes('sounds/numbers/one.mp3') && files.includes('pictures/hen.webp'));
});
