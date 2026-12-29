// Makes the listening page: one file a parent can open on a phone or iPad, with the sounds inside it.
//   node scripts/listen.mjs report/sounds.json report/listen.html             sounds still to be approved
//   node scripts/listen.mjs report/sounds.json report/listen.html --doubts    only sounds with a doubt, approved or not
// The parent's choices come back as text to paste into the chat, for scripts/approve.mjs --answer.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TITLES = { letters: 'letter', stops: 'start of a word', words: 'word', numbers: 'number', voice: 'instruction' };

// The short code ties an answer to the exact recording that was heard.
export function readAnswer(text) {
  const approved = [], redo = [];
  for (const line of text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)) {
    const [, verb, sound, code, note] = line.match(/^(ok|redo) ([a-z]+\/[a-z]+\.mp3) ([0-9a-f]{12})(?: (.*))?$/) ?? [];
    if (verb === 'ok') approved.push({ sound, code });
    else if (verb === 'redo') redo.push({ sound, code, note: note ?? '' });
    else if (/^(ok|redo)\b/i.test(line)) throw new Error(`Cannot read this line: ${line}`);
  }
  return { approved, redo };
}

export async function listeningPage(root, results) {
  const template = await readFile(new URL('./listen.html', import.meta.url), 'utf8');
  const order = [...results].sort((a, b) => b.doubts.length - a.doubts.length);
  const items = await Promise.all(order.map(async ({ sound, doubts, approved, line }) => {
    const data = await readFile(path.join(root, 'assets/sounds', sound));
    const [kind, name] = sound.replace('.mp3', '').split('/');
    return { sound, name: line ?? name, kind: TITLES[kind] ?? kind, doubts, approved, code: createHash('sha256').update(data).digest('hex').slice(0, 12), audio: `data:audio/mpeg;base64,${data.toString('base64')}` };
  }));
  return template.replace('/*ITEMS*/[]', () => JSON.stringify(items).replaceAll('<', '\\u003c'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const [from, to, flag] = process.argv.slice(2);
  const all = JSON.parse(await readFile(from, 'utf8'));
  const results = all.filter(r => flag === '--doubts' ? r.doubts.length : !r.approved);
  await writeFile(to, await listeningPage(root, results));
  console.log(`${results.length} sounds to hear, in ${to}`);
}
