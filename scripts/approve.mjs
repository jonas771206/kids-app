// Records that a parent has heard and approved these exact recordings.
//   node scripts/approve.mjs letters/a.mp3 stops/ca.mp3
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('../data/approved-sounds.json', import.meta.url);
const approved = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));
for (const sound of process.argv.slice(2)) {
  approved[sound] = createHash('sha256').update(await readFile(new URL(`../assets/sounds/${sound}`, import.meta.url))).digest('hex');
}
await writeFile(file, JSON.stringify(Object.fromEntries(Object.entries(approved).sort()), null, 2) + '\n');
