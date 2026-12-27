// Serves dist/ for trying the app and for the browser tests.
//   node scripts/serve.mjs [port]     then open http://localhost:8080/some/folder/
// It uses a folder on purpose, because the real web address has one too.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

export function serve({ dir, port = 0, base = '/some/folder/', blocked = new Set() }) {
  const server = createServer(async (req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.normalize(url.slice(base.length) || 'index.html');
    if (!url.startsWith(base) || file.startsWith('..') || blocked.has(file)) return res.writeHead(404).end();
    try {
      const body = await readFile(path.join(server.dir, file));
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  server.dir = dir; // tests swap this to act out an update
  return new Promise(done => server.listen(port, '127.0.0.1', () => done({ server, url: `http://localhost:${server.address().port}${base}` })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = fileURLToPath(new URL('../dist', import.meta.url));
  console.log((await serve({ dir, port: Number(process.argv[2]) || 8080 })).url);
}
