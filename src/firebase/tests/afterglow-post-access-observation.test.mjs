import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDocFromServer, setDoc, updateDoc, deleteDoc, onSnapshot } from 'firebase/firestore';

const projectId = 'demo-tripmate-foundation';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');

test('post listener alone does not observe changed rule dependencies in the local emulator', async () => {
  const env = await initializeTestEnvironment({projectId, firestore:{host:'127.0.0.1',port:8080}});
  const suffix = randomBytes(6).toString('hex');
  const viewer = `v5-access-viewer-${suffix}`;
  const author = `v5-access-author-${suffix}`;
  const post = `v5-access-post-${suffix}`;
  const paths = [`members/${viewer}`, `profiles/${author}`, `posts/${post}`];
  const db = env.authenticatedContext(viewer, {aud:projectId}).firestore();
  let stop;
  try {
    await env.withSecurityRulesDisabled(async ctx => {
      const admin = ctx.firestore();
      const releaseId = (await getDocFromServer(doc(admin,'catalog/current'))).data().releaseId;
      await setDoc(doc(admin,paths[0]), {enabled:true, profileId:viewer});
      await setDoc(doc(admin,paths[1]), {status:'active',releaseId,name:'Synthetic author'});
      await setDoc(doc(admin,paths[2]), {status:'published',audience:'members',releaseId,authorId:author,version:'v1'});
    });
    const events=[];
    stop=onSnapshot(doc(db,paths[2]), {includeMetadataChanges:true}, snap => events.push({kind:'snapshot',server:!snap.metadata.fromCache}), err => events.push({kind:'error',code:err.code}));
    for(let i=0;i<40 && !events.some(e=>e.server);i++) await new Promise(resolve=>setTimeout(resolve,100));
    assert.ok(events.some(e=>e.server),'initial server snapshot');
    await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),paths[1]),{status:'disabled'}));
    await new Promise(resolve=>setTimeout(resolve,2000));
    assert.equal(events.length, 1, 'author change did not notify the original post listener during the observation window');
    await assert.rejects(getDocFromServer(doc(env.authenticatedContext(viewer, {aud:projectId}).firestore(),paths[2])), e=>e.code==='permission-denied');
    await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),paths[1]),{status:'active'}));
    await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),paths[0]),{enabled:false}));
    await new Promise(resolve=>setTimeout(resolve,2000));
    assert.equal(events.length, 1, 'membership change did not notify the original post listener during the observation window');
    await assert.rejects(getDocFromServer(doc(env.authenticatedContext(viewer, {aud:projectId}).firestore(),paths[2])), e=>e.code==='permission-denied');
  } finally {
    stop?.();
    await env.withSecurityRulesDisabled(async ctx => {for(const path of paths) await deleteDoc(doc(ctx.firestore(),path));});
    await env.cleanup();
  }
});
