import { mkdir, readFile, writeFile } from 'node:fs/promises';

const firebasePackage = new URL('./node_modules/firebase/', import.meta.url);
const webAssets = new URL('../app/web/firebase-sdk/', import.meta.url);
const { version } = JSON.parse(
  await readFile(new URL('package.json', firebasePackage), 'utf8'),
);
const cdnPrefix = `https://www.gstatic.com/firebasejs/${version}/`;

await mkdir(webAssets, { recursive: true });
for (const filename of [
  'firebase-app.js',
  'firebase-auth.js',
  'firebase-firestore-pipelines.js',
]) {
  const source = await readFile(new URL(filename, firebasePackage), 'utf8');
  await writeFile(new URL(filename, webAssets), source.replaceAll(cdnPrefix, './'));
}
