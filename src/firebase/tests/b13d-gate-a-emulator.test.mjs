import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDocFromServer, setDoc } from 'firebase/firestore';
import { accounts, paths, project } from '../b13c/pilot.mjs';
import { inventoryQuery, inventoryStatus } from '../b13d/gate-a.mjs';

const demo = 'demo-tripmate-foundation';
if (process.env.TRIPMATE_RUN_KIND !== 'b13c-emulator' || process.env.GCLOUD_PROJECT !== demo ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') {
  throw new Error('Run through scripts/verify-cloud-pilot.ps1 on the loopback Emulator.');
}
const base = `http://127.0.0.1:8080/v1/projects/${demo}/databases/(default)/documents`;
const headers = {authorization:'Bearer owner', 'content-type':'application/json'};
const remote = (path, method, payload) => fetch(base + path, {method, headers,
  body:payload === undefined ? undefined : JSON.stringify(payload), signal:AbortSignal.timeout(10_000)});

test('Gate A inventory detects a descendant under an absent ancestor', async () => {
  const parent = '/gateAInventory/unwritten';
  const leaf = `${parent}/unknownNested/leaf`;
  const doc = await remote(leaf, 'PATCH', {fields:{synthetic:{booleanValue:true}}});
  assert.equal(doc.status, 200);
  try {
    assert.equal((await remote(parent, 'GET')).status, 404);
    const roots = await remote(':listCollectionIds', 'POST', {pageSize:10});
    assert.equal(roots.status, 200);
    const descendants = await remote(':runQuery', 'POST', inventoryQuery);
    const rows = await descendants.json();
    assert.equal(descendants.status, 200, JSON.stringify(rows));
    assert.match(rows[0]?.document?.name ?? '', /\/gateAInventory\/unwritten\/unknownNested\/leaf$/);
    assert.equal(inventoryStatus(rows, await roots.json()).anyDocument, true);
  } finally {
    assert.equal((await remote(leaf, 'DELETE')).status, 200);
  }
});

test('B13C rules with Gate A inventory deny clients before membership and admission', async () => {
  const rules = readFileSync(new URL('../b13c/firestore.rules', import.meta.url), 'utf8');
  const env = await initializeTestEnvironment({projectId:project, firestore:{host:'127.0.0.1', port:8080, rules}});
  const claims = {aud:project, firebase:{sign_in_provider:'password'}};
  try {
    await env.clearFirestore();
    for (const role of ['owner', 'viewer', 'outsider']) {
      const db = env.authenticatedContext(accounts[role].uid, claims).firestore();
      await assertFails(getDocFromServer(doc(db, paths.catalog)));
      await assertFails(getDocFromServer(doc(db, role === 'owner' ? paths.plan : paths.projection)));
      await assertFails(setDoc(doc(db, paths.admission), {sparkApproved:true}));
    }
    await assertFails(getDocFromServer(doc(env.unauthenticatedContext().firestore(), paths.catalog)));
  } finally {
    await env.cleanup();
  }
});
