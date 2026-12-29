// The page that shows what was checked, for whoever decides about the change. One file, so it can be sent.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

export function verdict(checks, waiting) {
  const failed = checks.filter(c => !c.ok);
  if (failed.length) return { code: 1, title: `Needs work: ${failed.map(c => c.name).join(', ')}` };
  if (waiting) return { code: 2, title: `Ready, except that a parent has to hear ${waiting} new sound${waiting === 1 ? '' : 's'}` };
  return { code: 0, title: 'Everything that can be checked here is fine' };
}

const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

export async function reportPage({ result, commit, checks, waiting, notChecked, changed, screens }) {
  const inline = async (file, type) => `data:${type};base64,${(await readFile(path.join(screens, file))).toString('base64')}`;
  const files = (await readdir(screens).catch(() => [])).sort();
  const pictures = await Promise.all(files.filter(f => f.endsWith('.jpg')).map(async f =>
    `<figure><img src="${await inline(f, 'image/jpeg')}" alt=""><figcaption>${safe(f.replace('.jpg', '').replace(/-\d-/, ': ').replaceAll('-', ' '))}</figcaption></figure>`));
  const video = (await Promise.all(files.filter(f => f.endsWith('.mp4')).map(async f => `<video controls muted playsinline src="${await inline(f, 'video/mp4')}"></video>`))).join('\n');
  const list = items => `<ul>${items.map(i => `<li>${safe(i)}</li>`).join('')}</ul>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Check report</title>
<style>
body{margin:0;padding:20px 16px 60px;background:#fffaf0;color:#1d1a12;font:17px/1.5 -apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:900px;margin:auto}h1{font-size:26px;line-height:1.2;margin:0 0 4px;padding:16px;border-radius:16px;background:${['#c9ecb4', '#ffc9d2', '#ffd23f'][result.code]}}
h2{font-size:20px;margin:28px 0 8px}ul{margin:0;padding-left:20px}pre{overflow:auto;padding:12px;background:#f0e8d6;border-radius:8px;font-size:13px}
.shots{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;align-items:start}figure{margin:0}
img,video{width:100%;display:block;border-radius:10px;border:1px solid #d9cfb8}figcaption{font-size:14px;color:#5c5647}
</style></head><body><main>
<h1>${safe(result.title)}</h1><p>Version ${safe(commit)}</p>
<h2>Checked</h2><ul>${checks.map(c => `<li><b>${c.ok ? 'Fine' : 'Needs work'}</b>: ${safe(c.name)}${c.ok || !c.detail ? '' : `<pre>${safe(c.detail)}</pre>`}</li>`).join('')}</ul>
<h2>Not checked</h2>${list(notChecked)}
${waiting.length ? `<h2>For a parent to hear</h2>${list(waiting)}` : ''}
${changed.length ? `<h2>Words that changed</h2><p>${safe(changed.join(', '))}</p>` : ''}
<h2>What it looks like</h2>${video}<div class="shots">${pictures.join('\n')}</div>
</main></body></html>
`;
}
