import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { approve } from '../scripts/approve.mjs';
import { listeningPage, readAnswer } from '../scripts/listen.mjs';
import { verdict } from '../scripts/report.mjs';
import { missed } from '../scripts/targets.mjs';

const code = data => createHash('sha256').update(data).digest('hex').slice(0, 12);

async function project() {
  const root = await mkdtemp(path.join(tmpdir(), 'kids-app-'));
  await mkdir(path.join(root, 'data'));
  await mkdir(path.join(root, 'assets/sounds/words'), { recursive: true });
  await writeFile(path.join(root, 'data/approved-sounds.json'), '{}');
  await writeFile(path.join(root, 'assets/sounds/words/sit.mp3'), 'one');
  return root;
}
const approvals = async root => JSON.parse(await readFile(path.join(root, 'data/approved-sounds.json'), 'utf8'));

test('reads a parent\'s answer, also with other text around it', () => {
  assert.deepEqual(readAnswer(`Here you go\nok words/sit.mp3 0123456789ab\n redo stops/si.mp3 ba9876543210 sounds like "se"\r\n`), {
    approved: [{ sound: 'words/sit.mp3', code: '0123456789ab' }],
    redo: [{ sound: 'stops/si.mp3', code: 'ba9876543210', note: 'sounds like "se"' }],
  });
});

test('takes any kind of sound, such as numbers', () =>
  assert.deepEqual(readAnswer('ok numbers/three.mp3 0123456789ab').approved, [{ sound: 'numbers/three.mp3', code: '0123456789ab' }]));

test('refuses a damaged answer, so that nothing is lost quietly', () => assert.throws(() => readAnswer('ok words/sit.mp3 0123'), /Cannot read/));

test('approves the recording that was heard', async () => {
  const root = await project();
  await approve(root, [{ sound: 'words/sit.mp3', code: code('one') }]);
  assert.ok((await approvals(root))['words/sit.mp3']);
});

test('approves nothing if a sound changed after it was heard', async () => {
  const root = await project();
  await writeFile(path.join(root, 'assets/sounds/words/sit.mp3'), 'two');
  await assert.rejects(approve(root, [{ sound: 'words/sit.mp3', code: code('one') }]), /has changed/);
  assert.deepEqual(await approvals(root), {});
});

test('the listening page holds the sound itself, doubtful ones first', async () => {
  const root = await project();
  await writeFile(path.join(root, 'assets/sounds/words/pig.mp3'), 'pig');
  const page = await listeningPage(root, [{ sound: 'words/sit.mp3', doubts: [] }, { sound: 'words/pig.mp3', doubts: ['heard </script>'] }]);
  assert.ok(page.includes(Buffer.from('one').toString('base64')) && page.includes(code('one')));
  assert.ok(page.indexOf('words/pig.mp3') < page.indexOf('words/sit.mp3'));
  assert.ok(!page.includes('heard </script>'));
});

test('a failed check outranks waiting for a parent', () => {
  const ok = { name: 'Rules', ok: true }, bad = { name: 'New sounds', ok: false };
  assert.equal(verdict([ok], 0).code, 0);
  assert.equal(verdict([ok], 3).code, 2);
  assert.equal(verdict([ok, bad], 3).code, 1);
});

test('notices a missed speed target, and a number that is missing', () => {
  const fine = { load: 1000, download: 20e6, tap: 100 };
  assert.deepEqual(missed(fine), []);
  assert.match(missed({ ...fine, load: 1001 }).join(), /^First load/);
  assert.match(missed({ ...fine, download: 20.1e6 }).join(), /^Download: 20\.1 MB/);
  assert.match(missed({ ...fine, tap: 130 }).join(), /^Tap to sound: 130 ms/);
  assert.match(missed({ ...fine, tap: undefined }).join(), /could not be measured/);
});
