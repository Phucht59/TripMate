import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const [directory, portText] = process.argv.slice(2);
const root = resolve(directory);
const port = Number(portText);
const host = '127.0.0.1';
const media = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
}));
const entry = new Set([
  '/index.html', '/flutter_bootstrap.js', '/flutter.js', '/main.dart.js',
  '/favicon.png', '/manifest.json', '/version.json',
]);
const directories = ['/assets/', '/canvaskit/', '/icons/'];
const csp = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; " +
  "connect-src 'self' https://thumb.wikimedia.org; img-src 'self' data: blob: https://thumb.wikimedia.org; style-src 'self' 'unsafe-inline'; " +
  "font-src 'self' data: blob:; worker-src 'self' blob:; manifest-src 'self'; " +
  "base-uri 'self'; frame-ancestors 'none'; form-action 'none'";

await readFile(resolve(root, 'index.html'));
createServer(async (request, response) => {
  if (request.headers.host !== `${host}:${port}`) return response.writeHead(403).end();
  if (!['GET', 'HEAD'].includes(request.method)) return response.writeHead(405).end();
  let path;
  try {
    path = decodeURIComponent(new URL(request.url, `http://${host}:${port}`).pathname);
  } catch {
    return response.writeHead(400).end();
  }
  if (path === '/') path = '/index.html';
  if (!entry.has(path) && !directories.some(prefix => path.startsWith(prefix))) {
    return response.writeHead(404).end();
  }
  if (!/^\/[\w./-]+$/.test(path) || path.split('/').includes('..')) return response.writeHead(400).end();
  const file = resolve(root, '.' + path);
  if (!file.startsWith(root + sep)) return response.writeHead(400).end();
  try {
    const body = await readFile(file);
    response.writeHead(200, {
      'content-type': media.get(extname(file)) ?? 'application/octet-stream',
      'content-length': body.length,
      'cache-control': 'no-cache',
      'content-security-policy': csp,
      'x-content-type-options': 'nosniff',
    });
    return response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    return response.writeHead(404).end();
  }
}).listen(port, host, () => process.stdout.write(`TripMate: http://${host}:${port}\n`));
