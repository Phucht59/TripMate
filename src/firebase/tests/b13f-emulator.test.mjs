import assert from 'node:assert/strict';
import { mkdtemp, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { project, paths } from '../b13c/pilot.mjs';
import { prepareOperator } from '../b13e/operator.mjs';
import { withOperatorJournal } from '../b13e/operator-store.mjs';
import { loopbackOperator } from '../b13f/operator-adapter.mjs';
import { context, day, snapshot, start } from './b13e-fixture.mjs';

assert.equal(process.env.TRIPMATE_RUN_KIND, 'b13c-emulator');
assert.equal(process.env.GCLOUD_PROJECT, 'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');

test('persistent operator adapter reconciles both uncertain cleanup outcomes on the actual loopback Emulator', async () => {
  const env = await initializeTestEnvironment({projectId:project, firestore:{host:'127.0.0.1', port:8080}});
  const folder = await mkdtemp(join(tmpdir(), 'tripmate-b13f-'));
  let now = start;
  let fault;
  const clock = () => now;
  const fetcher = async (url, options) => {
    const target = new URL(url);
    assert.equal(target.origin, 'http://127.0.0.1:8080');
    if (!target.pathname.endsWith(':commit') || !fault) return fetch(url, options);
    const rows = JSON.parse(options.body).writes;
    if (fault === 'before-delete' && rows.every(row => row.delete)) {
      fault = undefined;
      throw new Error('simulated disconnect before apply');
    }
    const reply = await fetch(url, options);
    if (fault === 'after-close' && rows[0].updateMask?.fieldPaths.includes('sparkApproved')) {
      fault = undefined;
      assert.equal(reply.status, 200);
      await reply.arrayBuffer();
      throw new Error('simulated lost close response');
    }
    return reply;
  };
  const session = operation => withOperatorJournal(folder, async ({journal, persist}) => {
    const transport = loopbackOperator({journal, persist, inspect:async () => ({...snapshot, atUtc:new Date(now).toISOString()}),
      clientsStopped:async () => true, fetcher});
    const run = prepareOperator({approvalContext:context(), journal, persist, transport, now:clock});
    return operation(run,transport,journal);
  });
  try {
    await env.clearFirestore();
    await session(async (run, transport) => {
      await run('rest','seed');
      await run('rest','open-admission');
      assert.equal((await transport.forAction('rest-smoke').get(paths.admission)).fields.sparkApproved.booleanValue, true);
      assert.equal(transport.usage().operator.writes, 13);
    });
    now = Date.parse(`${day}T13:16:00Z`);
    fault = 'after-close';
    await session(async (run, _transport, journal) => {
      await run('rest','close-admission');
      assert.equal(journal.rest['close-admission'].verified, true);
      assert.equal(journal.rest['close-admission'].lastResult, 'UNKNOWN');
    });
    fault = 'before-delete';
    await session(async (run, transport) => {
      await assert.rejects(run('rest','cleanup'), {code:'CLEANUP_NOT_VERIFIED'});
      assert.equal(transport.usage().cleanup.deletes, 13);
    });
    await session(async (run, transport, journal) => {
      await run('rest','cleanup');
      await run('rest','cleanup');
      assert.equal(journal.rest.cleanup.attempts, 2);
      const counts = transport.usage();
      assert.equal(counts.cleanup.deletes, 26);
      assert.equal(counts.cleanup.writes, 1);
      assert.equal(counts.cleanup.reservedResponseBytes, 0);
      assert.equal(counts.cleanup.unsettled, 0);
      console.log(JSON.stringify({suite:'B13F_LOOPBACK_OPERATOR', counts,
        markerAbsent:true, inventoryEmpty:true, cloudMutations:0}));
    });
  } finally {
    await env.clearFirestore();
    await env.cleanup();
    await unlink(join(folder, 'operator-journal.json')).catch(error => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(folder);
  }
});

test('adapter inventory detects descendants and refuses to claim completeness at its sentinel', async () => {
  const env = await initializeTestEnvironment({projectId:project, firestore:{host:'127.0.0.1', port:8080}});
  const transport = loopbackOperator({journal:{}, persist:async () => {}, inspect:async () => snapshot, clientsStopped:async () => true});
  const action = transport.forAction('seed');
  try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await setDoc(doc(db, 'unknownRoot/unwritten/nested/leaf'), {synthetic:true});
      const found = await action.inventory();
      assert.equal(found.complete, true);
      assert.deepEqual(found.rows.map(row => row.path), ['unknownRoot/unwritten/nested/leaf']);
      await Promise.all(Array.from({length:37}, (_, id) => setDoc(doc(db, `sentinel/${id}`), {synthetic:true})));
      const capped = await action.inventory();
      assert.equal(capped.rows.length, 38);
      assert.equal(capped.complete, false);
    });
  } finally {
    await env.clearFirestore();
    await env.cleanup();
  }
});
