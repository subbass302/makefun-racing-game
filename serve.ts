// Local preview server: serves ./game on 127.0.0.1 (default port 8080,
// override with --port N). Used to play the game and to capture the
// screenshots. Static files only; paths that escape game/ are refused.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = resolve(fileURLToPath(new URL('./game', import.meta.url)));

const argv = process.argv.slice(2);
const portFlag = argv.indexOf('--port');
const asked = portFlag === -1 ? 8080 : Number(argv[portFlag + 1]);
const port = Number.isInteger(asked) && asked > 0 && asked < 65536 ? asked : 8080;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

async function resolveFile(urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch { return null; }
  if (rel === '/' || rel === '') rel = '/index.html';
  const full = resolve(join(gameRoot, '.' + rel));
  if (full !== gameRoot && !full.startsWith(gameRoot + sep)) return null; // traversal guard
  try {
    const st = await stat(full);
    if (st.isDirectory()) {
      const index = join(full, 'index.html');
      const ist = await stat(index);
      return ist.isFile() ? index : null;
    }
    return st.isFile() ? full : null;
  } catch { return null; }
}

const server = createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const file = await resolveFile(urlPath);
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('not found');
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    res.end(body);
  } catch {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('read error');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('TURBO SUNSET GP preview at http://127.0.0.1:' + port + '/');
});
