import { readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentPolicy, projectBackup, reconcile, requireFreshAuthority, seal, unseal, writeArchive } from './recovery-b12.mjs';
import { readSnapshot } from './recovery-snapshot-b12.mjs';
import { checkPublishingEnvironment } from './publish-b09.mjs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { disableFixtureAccount, pruneRecoveryJournal } from './privacy-b12.mjs';

const workspace = fileURLToPath(new URL('..',import.meta.url));
const folder = resolve(workspace,'data/backups/b12');
const filename = /^[a-z0-9][a-z0-9-]{0,48}$/;

function path(name, isolated = false) {
  if (!filename.test(name ?? '')) throw new Error('Invalid recovery artifact name');
  return resolve(folder,isolated ? 'isolated' : '',name+'.b12');
}
async function bounded(file, limit) {
  if ((await stat(file)).size > limit) throw new Error('Recovery input exceeds byte cap');
  return readFile(file);
}
async function keyFile() {
  const provided = process.env.TRIPMATE_B12_KEY_FILE;
  if (!provided || !isAbsolute(provided)) throw new Error('Set an absolute path to a private fixture key outside the workspace');
  const file = await realpath(provided);
  const relation = relative(await realpath(workspace),file);
  if (!isAbsolute(relation) && relation !== '..' && !relation.startsWith('..\\') && !relation.startsWith('../')) {
    throw new Error('The recovery key must be stored outside the workspace');
  }
  const key = await bounded(file,32);
  if (key.length !== 32) throw new Error('Recovery key file must contain exactly 32 random bytes');
  return key;
}

async function main() {
  checkPublishingEnvironment();
  const [action,first,second,third,fourth,...extra] = process.argv.slice(2);
  if (!extra.length && ['disable-fixture','prune-operations'].includes(action) && first && !second) {
    const env = await initializeTestEnvironment({projectId:'demo-tripmate-foundation',firestore:{host:'127.0.0.1',port:8080}});
    try {
      await env.withSecurityRulesDisabled(async context => {
        const operator = action === 'disable-fixture' ? disableFixtureAccount : pruneRecoveryJournal;
        console.log(JSON.stringify({result:await operator(context.firestore(),first)}));
      });
    } finally { await env.cleanup(); }
    return;
  }
  const key = await keyFile();
  try {
    if (['backup','policy'].includes(action) && first && !second) {
      const snapshot = await readSnapshot();
      const output = action === 'backup' ? projectBackup(snapshot) : currentPolicy(snapshot);
      await writeArchive(path(first),seal(output,key));
      console.log(JSON.stringify({kind:output.kind,digest:output.digest,capturedAt:output.capturedAt,
        ...(action === 'backup' ? {manifest:output.payload.manifest} : {})}));
    } else if (action === 'restore' && fourth && !extra.length) {
      const started = performance.now();
      const backup = unseal(await bounded(path(first),2097280),key);
      const policy = unseal(await bounded(path(second),2097280),key);
      requireFreshAuthority(policy,currentPolicy(await readSnapshot()));
      const candidate = reconcile(backup,policy,third);
      await writeArchive(path(fourth,true),seal(candidate,key));
      const saved = unseal(await bounded(path(fourth,true),2097280),key);
      if (saved.digest !== candidate.digest) throw new Error('Isolated candidate did not verify');
      console.log(JSON.stringify({...saved.payload.report,digest:saved.digest,elapsedMs:performance.now()-started}));
    } else throw new Error('Use backup NAME, policy NAME, or restore BACKUP POLICY CURRENT_DIGEST CANDIDATE');
  } finally { key.fill(0); }
}

main().catch(error => {
  // Never send private rows or SDK diagnostic bodies to the terminal.
  console.error(error instanceof SyntaxError ? 'Invalid recovery artifact JSON' : error.message.split('\n')[0]);
  process.exitCode = 1;
});
