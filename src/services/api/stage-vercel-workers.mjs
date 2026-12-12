import {copyFile, mkdir} from 'node:fs/promises';

const source = new URL('./worker-source/', import.meta.url);
const target = new URL('./workers/', import.meta.url);
await mkdir(target, {recursive: true});
await Promise.all([
  'catalog-mode.mjs', 'editor-b06.mjs', 'firestore-port.mjs',
  'plan-b06.mjs', 'plan-edits.mjs', 'privacy-b12.mjs',
  'publish-b09.mjs', 'share-b10.mjs',
].map(module => copyFile(new URL(module, source), new URL(module, target))));
