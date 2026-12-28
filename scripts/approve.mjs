// Records that a parent has heard and approved these exact recordings.
//   node scripts/approve.mjs letters/a.mp3 stops/ca.mp3
//   node scripts/approve.mjs --answer answer.txt     the text a parent copied from the listening page
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAnswer } from './listen.mjs';

export async function approve(root, sounds) {
  const file = path.join(root, 'data/approved-sounds.json');
  const approved = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));
  for (const { sound, code } of sounds) {
    const sha = createHash('sha256').update(await readFile(path.join(root, 'assets/sounds', sound))).digest('hex');
    if (code && !sha.startsWith(code)) throw new Error(`${sound} has changed since the parent heard it. Nothing was approved.`);
    approved[sound] = sha;
  }
  await writeFile(file, JSON.stringify(Object.fromEntries(Object.entries(approved).sort()), null, 2) + '\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const args = process.argv.slice(2);
  try {
    if (args[0] === '--answer') {
      const { approved, redo } = readAnswer(await readFile(args[1], 'utf8'));
      await approve(root, approved);
      console.log(`Approved ${approved.length}.`);
      for (const { sound, note } of redo) console.log(`Make again: ${sound}${note && ` (${note})`}`);
    } else await approve(root, args.map(sound => ({ sound })));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
