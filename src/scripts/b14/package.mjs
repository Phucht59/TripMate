import { createHash } from 'node:crypto';
import { copyFile, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { parseCatalogRelease } from '../../firebase/catalog-release.mjs';
import { projectTripSources } from '../../firebase/project-b05.mjs';

const [root, catalog] = process.argv.slice(2);
if (!root || !catalog) throw new Error('Build and B11 staging directories are required');
const from = path => new URL(path, import.meta.url);
const bootstrap = join(root, 'flutter_bootstrap.js');
const source = await readFile(bootstrap, 'utf8');
const loader = Math.max(source.lastIndexOf('async function startTripMate() {'),
  source.lastIndexOf("window.addEventListener('flutter-first-frame'"));
if (loader < 0 || !source.slice(0, loader).includes('_flutter.buildConfig')) {
  throw new Error('Unreviewed Flutter web bootstrap');
}
await writeFile(bootstrap, source.slice(0, loader).trimEnd() + `
window.addEventListener('flutter-first-frame', () => document.querySelector('#loading')?.remove(), {once: true});
_flutter.loader.load({config: {
  canvasKitBaseUrl: '/canvaskit/', canvasKitVariant: 'full',
  fontFallbackBaseUrl: '/assets/fonts/fallback/',
}}).catch(() => {
  const loading = document.querySelector('#loading');
  if (loading) loading.textContent = 'TripMate could not open. Reconnect to the laptop and open the app again.';
});
`);
await copyFile(from('./index.html'), join(root, 'index.html'));
await copyFile(from('./device.js'), join(root, 'b14-device.js'));
await copyFile(from('../../firebase/plan-edits.mjs'), join(root, 'plan-edits.mjs'));
const {releaseId, digest, release} = parseCatalogRelease(await readFile(join(catalog, 'current.json'), 'utf8'), {real: true});
const quality = JSON.parse(await readFile(join(catalog, 'dq-report.json'), 'utf8'));
if (release.region !== 'singapore' || quality.publishable !== true ||
    quality.digest !== digest || quality.releaseId !== releaseId ||
    quality.accepted !== release.places.length || Object.keys(release.assets).length !== 0) {
  throw new Error('Expected an eligible B11 release and its data-quality report');
}
const {sources} = await projectTripSources(releaseId, release);
await writeFile(join(root, 'catalog.json'), JSON.stringify({
  releaseId,
  destinations: release.destinations,
  places: release.places,
  guides: release.guides,
  sources: release.sources,
  policies: release.sourcePolicies,
  tripSources: Object.fromEntries(sources.filter(([, source]) => source.kind === 'guide')),
}));
const manifestPath = join(root, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
await writeFile(manifestPath, JSON.stringify({
  ...manifest,
  id: '/',
  start_url: '/',
  scope: '/',
  name: 'TripMate Local',
  short_name: 'TripMate',
  description: 'Discover places and plan trips on this device',
  display: 'standalone',
  background_color: '#fbf7f1',
  theme_color: '#fbf7f1',
}, null, 2) + '\n');
await unlink(join(root, 'flutter_service_worker.js')).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});

const files = [];
async function collect(directory, path = '') {
  for (const item of await readdir(directory, {withFileTypes: true})) {
    // The fixture SDK may already be present in app/web from a B13 build.
    if (item.name.startsWith('.') || ['firebase-sdk','b14-worker.js','b14-build.json'].includes(item.name)) continue;
    if (!/^[A-Za-z0-9._-]+$/.test(item.name) || item.isSymbolicLink()) {
      throw new Error('Unexpected build path');
    }
    const relative = path + '/' + item.name;
    if (path === '/canvaskit' && !['canvaskit.js','canvaskit.wasm'].includes(item.name)) continue;
    if (item.isDirectory()) await collect(join(directory, item.name), relative);
    else if (item.isFile() && !/\.(?:map|br)$/.test(relative)) files.push(relative);
  }
}
await collect(root);
files.sort();
if (!['/index.html', '/main.dart.js', '/canvaskit/canvaskit.wasm'].every(file => files.includes(file))) {
  throw new Error('The local build is incomplete');
}
const hash = createHash('sha256');
let bytes = 0;
let wireBytes = 0;
for (const file of files) {
  const path = join(root, file.slice(1));
  const data = await readFile(path);
  hash.update(file + '\0');
  hash.update(createHash('sha256').update(data).digest());
  bytes += data.length;
  if (data.length >= 65536 && /\.(?:js|mjs|wasm)$/.test(file)) {
    const compressed = brotliCompressSync(data, {
      params: {[constants.BROTLI_PARAM_QUALITY]: 4},
    });
    await writeFile(path + '.br', compressed);
    wireBytes += compressed.length;
  } else wireBytes += data.length;
}
const worker = await readFile(from('./worker.js'), 'utf8');
hash.update(worker);
const version = hash.digest('hex');
const shell = ['/', ...files];
await writeFile(join(root, 'b14-worker.js'),
  `const BUILD = '${version}';\nconst FILES = ${JSON.stringify(shell)};\n` + worker);
await writeFile(join(root, 'b14-build.json'), JSON.stringify({version, files, bytes, wireBytes}, null, 2) + '\n');
console.log(JSON.stringify({version, assets: files.length, bytes, wireBytes}));
