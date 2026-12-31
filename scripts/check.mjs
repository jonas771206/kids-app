// The one check to run before calling anything done. Runs every check, then writes report/index.html.
//   npm run check              everything
//   npm run check -- --quick   leaves out the browser tests and the speed, while still working on something
// Ends with 0 when all is well, 1 when something needs work, 2 when only a parent's ear is missing.
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseWords, soundsFor } from '../src/words.js';
import { build } from './build.mjs';
import { listeningPage } from './listen.mjs';
import { reportPage, verdict } from './report.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'report');
const quick = process.argv.includes('--quick');
const env = { ...process.env };
// Some cloud machines have a browser here, and cannot download Playwright's own.
if (!env.CHROMIUM_PATH && existsSync('/opt/pw-browsers/chromium')) env.CHROMIUM_PATH = '/opt/pw-browsers/chromium';

const run = (file, args, extra = {}) => new Promise(done => {
  execFile(file, args, { cwd: root, env: { ...env, ...extra }, maxBuffer: 1 << 26 }, (error, stdout, stderr) => done({ ok: !error, text: `${stdout}${stderr}`.trim() }));
});
const git = (...args) => { try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const tail = text => text.split('\n').slice(-40).join('\n');

const checks = [];   // { name, ok, detail }
const notChecked = [ // always true, so always said
  'On a real iPad: touch, sound and the Home Screen',
  'Single letters and starts of words: only a parent can judge those',
];
const add = (name, ok, detail = '') => { checks.push({ name, ok, detail }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail && !ok ? `\n${detail}` : ''}`); };

await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, 'screens'), { recursive: true });

const rules = await run('npm', ['test']);
add('Rules', rules.ok, tail(rules.text));

const site = await mkdtemp(path.join(tmpdir(), 'kids-app-check-'));
let problems = [];
try { problems = (await build({ root, out: site, draft: true })).warnings; } catch (e) { problems = [e.message]; }
await rm(site, { recursive: true, force: true });
const broken = problems.filter(p => !p.startsWith('not approved by ear yet'));
add('Words, sounds and pictures all there', !broken.length, broken.join('\n'));

const approved = JSON.parse(await readFile(path.join(root, 'data/approved-sounds.json'), 'utf8'));
const waiting = new Set();
for (const kind of await readdir(path.join(root, 'assets/sounds'))) {
  for (const file of (await readdir(path.join(root, 'assets/sounds', kind))).filter(f => f.endsWith('.mp3'))) {
    const sha = createHash('sha256').update(await readFile(path.join(root, 'assets/sounds', kind, file))).digest('hex');
    if (approved[`${kind}/${file}`] !== sha) waiting.add(`${kind}/${file}`);
  }
}

let sounds = [];
const python = path.join(root, 'tools/sounds/work/venv/bin/python');
if (!waiting.size) add('New sounds: none', true);
else if (!existsSync(python)) add('New sounds', false, `${waiting.size} new sounds have not been checked. Run tools/sounds/setup.sh, then this again.`);
else {
  const file = path.join(out, 'sounds.json');
  const heard = await run(python, ['tools/sounds/check.py', '--json', file]);
  if (heard.ok) sounds = JSON.parse(await readFile(file, 'utf8'));
  const doubts = sounds.filter(s => s.doubts.length);
  add('New sounds', heard.ok && !doubts.length, heard.ok ? doubts.map(s => `${s.sound}: ${s.doubts.join('; ')}`).join('\n') : tail(heard.text));
  if (heard.ok) await writeFile(path.join(out, 'listen.html'), await listeningPage(root, sounds));
}

if (quick) notChecked.unshift('The browser tests and the speed were left out (--quick)');
else {
  const browsers = await run('npx', ['playwright', 'test']);
  add('The app in a browser', browsers.ok, tail(browsers.text));
  if (env.CHROMIUM_PATH) notChecked.unshift("Safari's engine: not on this machine; GitHub checks it on every pull request");
  const speed = await run('node', ['scripts/measure.mjs']); // on its own, so that nothing else slows it down
  add('Speed and download size', speed.ok, tail(speed.text));
}

const changed = await changedWords();
const screens = path.join(out, 'screens');
const tour = await run('npx', ['playwright', 'test', '-c', 'playwright.screens.config.mjs'], { WORDS: (changed.length ? changed : ['red', 'bed']).slice(0, 6).join(','), SCREENS: screens });
add('A walk through the app', tour.ok, tail(tour.text));
if (changed.length > 6) notChecked.push(`Only the first 6 of ${changed.length} changed words are pictured. Not pictured: ${changed.slice(6).join(', ')}`);

const frames = path.join(screens, 'frames');
for (const name of existsSync(frames) ? await readdir(frames) : []) {
  const film = await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', path.join(frames, name, 'frames.txt'), '-vf', 'fps=15,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(screens, `${name}.mp4`)]);
  if (!film.ok) notChecked.push('No recording: ffmpeg is missing or failed');
}
await rm(frames, { recursive: true, force: true });

const result = verdict(checks, waiting.size);
const commit = `${git('rev-parse', '--short', 'HEAD')?.trim() ?? '?'}${git('status', '--porcelain') ? ' with changes not committed yet' : ''}`;
await writeFile(path.join(out, 'report.json'), JSON.stringify({ result, commit, checks, waiting: [...waiting], notChecked, changed }, null, 2));
await writeFile(path.join(out, 'index.html'), await reportPage({ result, commit, checks, waiting: [...waiting], notChecked, changed, screens }));
console.log(`\n${result.title}\nReport: report/index.html${sounds.length ? '\nFor a parent to hear: report/listen.html' : ''}\nNot checked:\n${notChecked.map(n => `- ${n}`).join('\n')}`);
process.exitCode = result.code;

// Words whose row, sounds or picture differ from main, so the report shows what this work touched.
async function changedWords() {
  const before = git('show', 'origin/main:data/words.csv');
  if (before === null) return [];
  const old = new Map(parseWords(before).map(w => [w.word, JSON.stringify(w)]));
  const files = new Set(`${git('diff', '--name-only', 'origin/main', '--', 'assets')}${git('ls-files', '--others', '--exclude-standard', 'assets')}`.split('\n'));
  let words;
  try { words = parseWords(await readFile(path.join(root, 'data/words.csv'), 'utf8')); } catch { return []; }
  return words.filter(w => old.get(w.word) !== JSON.stringify(w)
    || files.has(`assets/pictures/${w.picture}`) || files.has(`assets/sounds/words/${w.word}.mp3`)
    || w.stops.some(s => files.has(`assets/sounds/stops/${s}.mp3`))).filter(w => soundsFor(w).every(s => existsSync(path.join(root, 'assets/sounds', s)))).map(w => w.word);
}
