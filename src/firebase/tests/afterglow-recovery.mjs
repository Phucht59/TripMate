import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDocFromServer, setDoc } from 'firebase/firestore';

const projectId = 'demo-tripmate-afterglow-recovery';
const host = '127.0.0.1';
const port = 8180;
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, `${host}:${port}`);
const [action, baselinePath] = process.argv.slice(2);
assert.ok(['seed', 'verify'].includes(action));

const v5Path = new URL('../firestore.rules', import.meta.url);
const withTestAuthority = rules => rules.replaceAll('demo-tripmate-foundation', projectId);
async function start(path) {
  const rules = withTestAuthority(await readFile(path, 'utf8'));
  return initializeTestEnvironment({ projectId, firestore: { rules, host, port } });
}

const member = 'recovery-owner';
const outsider = 'recovery-member';
const releaseId = 'recovery-singapore';
const story = 'story-afterglow0000000000';
const fixture = {
  [`members/${member}`]: { enabled: true, profileId: member },
  [`members/${outsider}`]: { enabled: true, profileId: outsider },
  [`profiles/${member}`]: { status: 'active', releaseId, name: 'V5 recovery owner' },
  [`profiles/${outsider}`]: { status: 'active', releaseId, name: 'V5 recovery member' },
  [`recipientDirectory/${member}`]: { releaseId, name: 'V5 recovery owner', lookupName: 'v5 recovery owner', active: true },
  'catalog/current': { releaseId },
  [`posts/${story}`]: { status: 'published', audience: 'members', releaseId, authorId: member, version: 'v1' },
  [`posts/${story}/versions/v1`]: { title: 'V5 recovery trip story', body: 'Synthetic migration record' },
  [`posts/${story}/postLikes/${outsider}`]: { authorId: outsider },
  [`posts/${story}/reactionStats/current`]: { likes: 1 },
  [`users/${member}/storyDrafts/current`]: { revision: 2, draft: { title: 'Private recovery draft' }, mediaPreviews: [] },
};
const stats = `posts/${story}/reactionStats/current`;
const privateDraft = `users/${member}/storyDrafts/current`;
const client = (env, id) => env.authenticatedContext(id, { aud: projectId }).firestore();
const read = (db, path) => getDocFromServer(doc(db, path));

async function assertCurrent(env) {
  const owner = client(env, member);
  const memberClient = client(env, outsider);
  assert.equal((await assertSucceeds(read(owner, stats))).data().likes, 1);
  assert.equal((await assertSucceeds(read(owner, privateDraft))).data().revision, 2);
  await assertFails(read(memberClient, privateDraft));
  assert.equal((await assertSucceeds(read(memberClient, `recipientDirectory/${member}`))).data().name, 'V5 recovery owner');
  await assertFails(read(owner, `posts/${story}/postLikes/${outsider}`));
}

const current = await start(v5Path);
try {
  await current.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const [path, row] of Object.entries(fixture)) {
      if (action === 'seed') await setDoc(doc(db, path), row);
      else assert.deepEqual((await read(db, path)).data(), row);
    }
  });
  await assertCurrent(current);
} finally {
  await current.cleanup();
}

if (action === 'verify') {
  assert.ok(baselinePath, 'Supply the baseline rules copied from the recorded Git revision');
  const rollback = await start(baselinePath);
  try {
    const owner = client(rollback, member);
    await assertSucceeds(read(owner, `posts/${story}/versions/v1`));
    await assertFails(read(owner, stats));
    await assertFails(read(owner, privateDraft));
    await assertFails(read(owner, `recipientDirectory/${member}`));
  } finally {
    await rollback.cleanup();
  }
  const resumed = await start(v5Path);
  try {
    await assertCurrent(resumed);
  } finally {
    await resumed.cleanup();
  }
}

console.log(JSON.stringify({ action, projectId, documents: Object.keys(fixture).length,
  restored: action === 'verify', rulesRollback: action === 'verify' }));
