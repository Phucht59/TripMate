import { createServer as http } from 'node:http';
import { createServer as https } from 'node:https';
import { readFile } from 'node:fs/promises';
import { isIPv4 } from 'node:net';
import { extname, join } from 'node:path';

const [address, prefixValue, root, tlsDirectory] = process.argv.slice(2);
const prefix = Number(prefixValue);
const ip = value => value.split('.').reduce((acc, octet) => (acc << 8) | Number(octet), 0) >>> 0;
const privateLan = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
if (!root || !tlsDirectory || !isIPv4(address) ||
    (address === '127.0.0.1' ? prefix !== 8 :
      !privateLan.test(address) || !Number.isInteger(prefix) || prefix < 8 || prefix > 32)) {
  throw new Error('A specific private LAN or loopback IPv4 address is required');
}
const mask = (0xffffffff << (32 - prefix)) >>> 0;
const local = (request, port) => {
  const remote = request.socket.remoteAddress?.replace(/^::ffff:/, '');
  return request.headers.host === `${address}:${port}` && isIPv4(remote ?? '') &&
    (ip(remote) & mask) === (ip(address) & mask);
};
const types = new Map(Object.entries({
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8',
  '.bin': 'application/octet-stream',
}));
const manifest = JSON.parse(await readFile(join(root,'b14-build.json'), 'utf8'));
if (!/^[a-f0-9]{64}$/.test(manifest.version) || !Array.isArray(manifest.files) ||
    !manifest.files.includes('/index.html') ||
    manifest.files.some(path => !/^(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)+$/.test(path))) {
  throw new Error('Unexpected B14 build manifest');
}
const published = new Set([...manifest.files, '/b14-worker.js']);
const [key, cert, ca] = await Promise.all(
  ['server.key','server.crt','tripmate-b14-ca.cer'].map(path => readFile(join(tlsDirectory,path))),
);
const csp = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; connect-src 'self'; " +
  "img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data: blob:; " +
  "worker-src 'self' blob:; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
const securePort = 8743;
const caPort = 8742;
const site = https({key, cert, minVersion:'TLSv1.2'}, async (request, response) => {
  if (!local(request, securePort)) return response.writeHead(403).end();
  if (!['GET','HEAD'].includes(request.method)) return response.writeHead(405).end();
  const pathname = request.url?.split('?', 1)[0];
  const path = pathname === '/' ? '/index.html' : pathname;
  if (!published.has(path)) return response.writeHead(404).end();
  try {
    const file = join(root,path.slice(1));
    const compressed = /(?:^|,\s*)br(?:\s*,|\s*$)/.test(request.headers['accept-encoding'] ?? '')
      ? await readFile(file + '.br').catch(error => {
          if (error.code !== 'ENOENT') throw error;
          return null;
        })
      : null;
    const content = compressed ?? await readFile(file);
    response.writeHead(200, {
      'content-type': types.get(extname(path)) ?? 'application/octet-stream',
      'content-length': content.length,
      ...(compressed ? {'content-encoding': 'br'} : {}),
      'vary': 'Accept-Encoding',
      'cache-control': 'no-cache',
      'content-security-policy': csp,
      'x-tripmate-build': manifest.version,
      'x-content-type-options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404).end();
  }
});
const setup = http((request, response) => {
  if (!local(request, caPort)) return response.writeHead(403).end();
  if (!['GET','HEAD'].includes(request.method)) return response.writeHead(405).end();
  if (request.url !== '/tripmate-b14-ca.cer') return response.writeHead(404).end();
  response.writeHead(200, {
    'content-type':'application/x-x509-ca-cert',
    'content-length':ca.length,
    'cache-control':'no-store',
  });
  response.end(request.method === 'HEAD' ? undefined : ca);
});
for (const [server, port] of [[site,securePort], [setup,caPort]]) {
  server.on('error', error => {
    console.error(`B14 listener ${port} failed (${error.code ?? 'error'})`);
    process.exit(1);
  });
  server.listen(port,address);
}
console.log(`Website: https://${address}:${securePort}/`);
console.log(`Certificate: http://${address}:${caPort}/tripmate-b14-ca.cer`);
console.log(`Build: ${manifest.version}`);
