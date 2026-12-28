// Checks the word list, sounds and pictures, then writes the app to dist/.
//   node scripts/build.mjs           refuses anything missing or not approved by ear
//   node scripts/build.mjs --draft   for trying things out: leaves unfinished words out
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { numberSound, thingPicture } from '../src/counting.js';
import { parseWords, soundsFor } from '../src/words.js';

const sha = data => createHash('sha256').update(data).digest('hex');
const readIfThere = file => readFile(file).catch(e => { if (e.code === 'ENOENT') return null; throw e; });

async function filesUnder(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(e => { if (e.code === 'ENOENT') return []; throw e; });
  return entries.filter(e => e.isFile() && !e.name.startsWith('.')).map(e => path.relative(dir, path.join(e.parentPath, e.name))).sort();
}

export async function build({ root, out, draft = false }) {
  const data = name => readFile(path.join(root, 'data', name), 'utf8');
  const approved = JSON.parse(await data('approved-sounds.json'));
  const problems = [];
  const dist = new Map(); // path in dist -> contents

  let words = parseWords(await data('words.csv'));
  const voice = (await filesUnder(path.join(root, 'assets/sounds/voice'))).map(f => `voice/${f}`);
  let counting = JSON.parse(await readIfThere(path.join(root, 'data/counting.json')) ?? 'null');
  const numbers = counting ? counting.numbers.map(numberSound) : [];
  const missing = new Set();
  for (const sound of new Set([...words.flatMap(soundsFor), ...numbers, ...voice])) {
    const contents = await readIfThere(path.join(root, 'assets/sounds', sound));
    if (!contents) { missing.add(sound); problems.push(`missing sound: ${sound}`); continue; }
    if (approved[sound] !== sha(contents)) problems.push(`not approved by ear yet: ${sound}`);
    dist.set(`sounds/${sound}`, contents);
  }
  for (const picture of new Set([...words.map(w => w.picture), ...(counting?.things.map(thingPicture) ?? [])])) {
    if (!picture) continue;
    const contents = await readIfThere(path.join(root, 'assets/pictures', picture));
    if (contents) dist.set(`pictures/${picture}`, contents);
    else problems.push(`missing picture: ${picture}`);
  }

  for (const file of await filesUnder(path.join(root, 'assets/scenes'))) dist.set(`scenes/${file}`, await readFile(path.join(root, 'assets/scenes', file)));
  for (const thing of counting?.things ?? []) {
    if (!dist.has(`scenes/${counting.scenes?.[thing]}.webp`)) problems.push(`missing scene behind: ${thing}`);
  }

  if (problems.length && !draft) throw new Error(problems.join('\n'));
  if (draft) {
    words = words.filter(w => !soundsFor(w).some(s => missing.has(s)));
    if (numbers.some(s => missing.has(s))) counting = null;
  }

  for (const file of await filesUnder(path.join(root, 'src'))) dist.set(file, await readFile(path.join(root, 'src', file)));
  for (const file of await filesUnder(path.join(root, 'assets/icons'))) dist.set(`icons/${file}`, await readFile(path.join(root, 'assets/icons', file)));

  const list = JSON.stringify({ words, counting });
  const files = [...dist.keys()].sort();
  const version = sha(files.map(f => `${f} ${sha(dist.get(f))}\n`).join('') + list).slice(0, 12);
  dist.set('words.json', JSON.stringify({ version, draft, words, counting }));
  files.push('words.json');
  const worker = dist.get('sw.js');
  if (worker) {
    const saved = files.filter(f => f !== 'sw.js');
    dist.set('sw.js', worker.toString().replace("'__VERSION__'", JSON.stringify(version)).replace("'__FILES__'", JSON.stringify(saved)));
  }

  await rm(out, { recursive: true, force: true });
  for (const [file, contents] of dist) {
    await mkdir(path.dirname(path.join(out, file)), { recursive: true });
    await writeFile(path.join(out, file), contents);
  }
  return { version, files, warnings: problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  try {
    const { version, files, warnings } = await build({ root, out: path.join(root, 'dist'), draft: process.argv.includes('--draft') });
    for (const w of warnings) console.warn(w);
    console.log(`Built version ${version}: ${files.length} files in dist/`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
