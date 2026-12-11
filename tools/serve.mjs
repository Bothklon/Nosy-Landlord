import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, ''), port = +process.env.PORT || 4173;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
createServer(async (q, r) => {
  try {
    const p = decodeURIComponent(q.url.split('?')[0]), f = resolve(root, '.' + (p === '/' ? '/index.html' : p));
    if (!f.startsWith(root + sep) || f.includes(sep + '.git')) throw 0;
    const b = await readFile(f), m = mime[extname(f)] || 'application/octet-stream';
    r.writeHead(200, { 'content-type': /text|json/.test(m) ? m + '; charset=utf-8' : m, 'cache-control': 'no-store' }); r.end(b);
  } catch { r.writeHead(404); r.end('not found'); }
}).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
