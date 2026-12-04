// Servidor de proves: fitxers estàtics + /exec amb la lògica real de Code.gs (simulador). Ús: node tests/serve.mjs [port]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeGas } from './gas.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = +process.argv[2] || 8790;
const g = makeGas();
g.setCfg('abierto', 'SI');
g.sheets.get('NESE').appendRow(['nese.prova@isvh.cat', 8]);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
let offline = false;

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/__offline') { offline = url.searchParams.get('on') === '1'; return res.end('ok'); }
  if (url.pathname === '/__sheet') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(Object.fromEntries([...g.sheets].map(([k, v]) => [k, v.rows])))); }
  if (url.pathname === '/__key') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(g.key())); }
  if (url.pathname === '/__cfg') { g.setCfg(url.searchParams.get('k'), url.searchParams.get('v')); return res.end('ok'); }
  if (url.pathname === '/exec') {
    if (offline) { req.socket.destroy(); return; }
    let body = ''; req.on('data', c => body += c);
    req.on('end', () => {
      if (req.headers['content-type'] && !/^text\/plain/.test(req.headers['content-type'])) console.warn('content-type no simple:', req.headers['content-type']);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(g.post(JSON.parse(body || '{}'))));
    });
    return;
  }
  const p = normalize(join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
  if (!p.startsWith(root)) { res.statusCode = 403; return res.end(); }
  try { const b = await readFile(p); res.setHeader('content-type', types[extname(p)] || 'application/octet-stream'); res.end(b); }
  catch { res.statusCode = 404; res.end('404'); }
}).listen(port, () => console.log(`http://localhost:${port}/?api=/exec`));
