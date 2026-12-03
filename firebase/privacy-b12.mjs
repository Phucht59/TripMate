import { collection, collectionGroup, doc, getDocFromServer, getDocsFromServer, limit,
  query, runTransaction, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { checkPublishingEnvironment } from './publish-b09.mjs';

const pageSize = 16;
const tripKey = /^[A-Za-z0-9]{20}$/;
const postKey = /^[a-z0-9][a-z0-9-]{0,47}$/;
const data = async ref => (await getDocFromServer(ref)).data();
const page = (root, ...conditions) => getDocsFromServer(query(root, ...conditions, limit(pageSize)));
const pathPage = (db, path, field, value) => page(collection(db,path), where(field,'==',value));

function putRefs(target, snapshots, predicate = () => true) {
  for (const entry of snapshots.docs) if (predicate(entry)) target.set(entry.ref.path, entry.ref);
}

export async function purgeTrip(db, id) {
  checkPublishingEnvironment(db);
  if (!tripKey.test(id)) throw new Error('Invalid Trip deletion key');
  const meta = doc(db,'tripMeta',id);
  const row = await data(meta);
  if (row?.state !== 'DELETION_PENDING') return row?.state === 'DELETED' ? 'complete' : 'unavailable';
  const uid = row.ownerId;
  const deletes = new Map();
  const user = key => `users/${uid}/${key}`;
  for (const [group, key] of [['editIntents','tripId'],['editIntents','targetId'],['shareIntents','payload.trip'],['shareIntents','trip'],
    ['socialIntents','payload.trip.id'],['socialIntents','draft.trip.id'],
    ['shareReceipts','trip'],['tripOperations','targetId'],['recoveryJournal','targetId']]) {
    putRefs(deletes, await pathPage(db,user(group),key,id), entry =>
      group !== 'tripOperations' || entry.id !== row.lastOperationId);
  }
  const origins = await page(collectionGroup(db,'versions'), where('trip.id','==',id));
  putRefs(deletes, origins, entry => entry.ref.path.startsWith(user('postOrigins') + '/'));
  return runTransaction(db, async tx => {
    const current = (await tx.get(meta)).data();
    if (current?.state !== 'DELETION_PENDING' || current.ownerId !== uid ||
        current.lastOperationId !== row.lastOperationId) return current?.state === 'DELETED' ? 'complete' : 'unavailable';
    const share = doc(db,'tripShareStates',id);
    const state = (await tx.get(share)).data();
    if (state?.viewId) {
      if (!tripKey.test(state.viewId) || !Array.isArray(state.entries) || state.entries.length > 12) {
        throw new Error('Share state exceeds deletion limits');
      }
      for (const {uid: recipient} of state.entries) {
        tx.delete(doc(db,'users',recipient,'sharedTripIndex',state.viewId));
        tx.delete(doc(db,'tripGrants',state.viewId,'recipients',recipient));
      }
      tx.delete(doc(db,'tripShareViews',state.viewId));
      tx.delete(doc(db,'tripShareBindings',state.viewId));
    }
    tx.delete(share);
    tx.delete(doc(db,'tripPlans',id));
    tx.delete(doc(db,'tripPrivate',id));
    for (const ref of deletes.values()) {
      if (ref.path.split('/').length === 4 && tripKey.test(ref.id)) {
        tx.set(doc(db,user('retiredOperations'),ref.id),{retired:true});
      }
      tx.delete(ref);
    }
    if (deletes.size) return 'pending';
    tx.set(meta, {...current,state:'DELETED',updatedAt:serverTimestamp()});
    return 'complete';
  }, {maxAttempts: 3});
}

export async function purgePost(db, id) {
  checkPublishingEnvironment(db);
  if (!postKey.test(id)) throw new Error('Invalid Post deletion key');
  const post = doc(db,'posts',id);
  const row = await data(post);
  if (row?.status !== 'deletion-pending') return row?.status === 'removed' ? 'complete' : 'unavailable';
  const author = await data(doc(db,'socialOwners',id));
  const versions = await page(collection(post,'versions'));
  return runTransaction(db, async tx => {
    const current = (await tx.get(post)).data();
    if (current?.status !== 'deletion-pending' || current.version !== row.version) {
      return current?.status === 'removed' ? 'complete' : 'unavailable';
    }
    for (const version of versions.docs) {
      tx.delete(version.ref);
      tx.delete(doc(db,'catalogReleases',row.releaseId,'tripSources',`template:${id}:${version.id}`));
      if (author?.uid) tx.delete(doc(db,'users',author.uid,'postOrigins',id,'versions',version.id));
    }
    if (row.templateKey) tx.delete(doc(db,'catalogReleases',row.releaseId,'tripSources',row.templateKey));
    if (versions.size) return 'pending';
    tx.delete(doc(db,'socialOwners',id));
    tx.set(post,{schema:1,status:'removed',removedAt:serverTimestamp()});
    return 'complete';
  }, {maxAttempts: 3});
}

// An operator may suppress a bounded fixture account. Auth credentials and
// remaining private owned records are outside this logical disable operation.
export async function disableFixtureAccount(db, uid) {
  checkPublishingEnvironment(db);
  if (typeof uid !== 'string' || !uid || uid.includes('/')) throw new Error('Invalid member key');
  const member = doc(db,'members',uid);
  const row = await runTransaction(db, async tx => {
    const current = (await tx.get(member)).data();
    if (current?.enabled !== true || !postKey.test(current.profileId)) return null;
    tx.update(member,{status:'disabling'});
    tx.update(doc(db,'profiles',current.profileId),{freezePublication:true});
    return current;
  });
  if (!row) return 'unavailable';
  const posts = await getDocsFromServer(query(collection(db,'posts'), where('authorId','==',row.profileId), limit(41)));
  if (posts.size > 40) throw new Error('Account exceeds bounded fixture suppression');
  return runTransaction(db, async tx => {
    const current = (await tx.get(member)).data();
    if (current?.enabled !== true || current.status !== 'disabling' || current.profileId !== row.profileId) return 'unavailable';
    const targets = [];
    for (const entry of posts.docs) {
      if ((await tx.get(entry.ref)).data()?.status === 'published') targets.push(entry.ref);
    }
    tx.set(member,{enabled:false,profileId:row.profileId,status:'disabled',disabledAt:serverTimestamp()});
    tx.set(doc(db,'profiles',row.profileId),{status:'disabled'});
    for (const ref of targets) tx.update(ref,{status:'deletion-pending'});
    return 'suppressed';
  }, {maxAttempts:3});
}

const retention = 7 * 86400000;
export async function pruneRecoveryJournal(db, uid, clock = Date.now) {
  checkPublishingEnvironment(db);
  if (typeof uid !== 'string' || !uid || uid.includes('/')) throw new Error('Invalid member key');
  const cutoff = clock()-retention;
  const drops = new Map();
  for (const [group,field,time] of [['recoveryJournal','issuedAt',new Date(cutoff)],
    ['tripOperations','committedAt',new Date(cutoff)],['editIntents','issuedAt',cutoff],
    ['socialIntents','retainedAt',cutoff],['shareIntents','retainedAt',cutoff],
    ['socialReceipts','committedAt',new Date(cutoff)],['shareReceipts','committedAt',new Date(cutoff)]]) {
    putRefs(drops,await page(collection(db,'users',uid,group),where(field,'<',time)));
  }
  if (!drops.size) return 0;
  const batch = writeBatch(db);
  for (const ref of drops.values()) {
    batch.set(doc(db,'users',uid,'retiredOperations',ref.id),{retired:true});
    batch.delete(ref);
  }
  await batch.commit();
  return drops.size;
}
