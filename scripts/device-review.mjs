// Local demo only. Serve the build to one test client, never the source tree or emulator admin UI.
import { readFile, mkdtemp } from 'node:fs/promises';
import { isIPv4 } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const [, , host, client, certificate] = process.argv;
const local = ip => isIPv4(ip) && /^(127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
const passphrase = process.env.TRIPMATE_REVIEW_PASS;
if (!local(host) || !local(client) || !certificate || !passphrase) {
  throw Error('Provide private host IPv4, test device IPv4, PKCS12 path and TRIPMATE_REVIEW_PASS.');
}
const pfx = await readFile(certificate);
const port = 4417;
const origin = 'https://' + host + ':' + port;
const auth = '^/(identitytoolkit\\.googleapis\\.com/v1/accounts:(signInWithPassword|lookup)|securetoken\\.googleapis\\.com/v1/token)(\\?|$)';
Object.assign(process.env, {
  VITE_FIREBASE_PROJECT_ID: 'demo-tripmate-foundation', VITE_FIREBASE_API_KEY: 'local-emulator',
  VITE_FIREBASE_AUTH_DOMAIN: host, VITE_FIREBASE_APP_ID: 'demo-local',
  VITE_FIREBASE_AUTH_EMULATOR_URL: 'same-origin', VITE_API_BASE_URL: '',
});
const config = {
  root: 'apps/web', mode: 'device-review', envDir: false,
  build: { outDir: await mkdtemp(join(tmpdir(), 'tripmate-review-')) },
};
await build(config);
const server = await preview({
  ...config,
  plugins: [{
    name: 'one-review-device',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.socket.remoteAddress !== client || (req.headers.host ?? req.headers[':authority']) !== host + ':' + port ||
            (req.headers.origin && req.headers.origin !== origin)) {
          res.writeHead(403).end();
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        next();
      });
    },
  }],
  preview: {
    host, port, strictPort: true, cors: false, https: { pfx, passphrase, ALPNProtocols: ['http/1.1'] },
    proxy: {
      '^/v1/': { target: 'http://127.0.0.1:8787', headers: { origin: 'http://127.0.0.1:4173' } },
      [auth]: 'http://127.0.0.1:9099',
    },
  },
});
server.printUrls();
