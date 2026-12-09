import { collection, collectionGroup, doc, getDocFromServer, getDocsFromServer, isAdminFirestore, limit,
  query, runTransaction, serverTimestamp, where, writeBatch } from './firestore-port.mjs';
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
    tx.set(meta, {...current,state:'DELETED',updatedAt:serverTimestamp(db)});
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
  const comments = await page(collection(post,'postComments'));
  const likes = await page(collection(post,'postLikes'));
  const media = new Map();
  if (author?.uid) {
    for (const version of versions.docs) {
      for (const asset of version.data().media ?? []) {
        if (/^[a-f0-9]{64}$/.test(asset.id)) {
          const reference = doc(db,'users',author.uid,'v5Media',asset.id);
          media.set(reference.path, reference);
        }
      }
    }
  }
  return runTransaction(db, async tx => {
    const current = (await tx.get(post)).data();
    if (current?.status !== 'deletion-pending' || current.version !== row.version) {
      return current?.status === 'removed' ? 'complete' : 'unavailable';
    }
    const retiring = [];
    for (const ref of media.values()) {
      const stored = (await tx.get(ref)).data();
      if (stored?.status === 'published' && stored.postId === id) retiring.push(ref);
    }
    for (const ref of retiring) {
      tx.update(ref, {status:'retired', expiresAt:Date.now() + 24 * 60 * 60 * 1000});
    }
    for (const version of versions.docs) {
      tx.delete(version.ref);
      tx.delete(doc(db,'catalogReleases',row.releaseId,'tripSources',`template:${id}:${version.id}`));
      if (author?.uid) tx.delete(doc(db,'users',author.uid,'postOrigins',id,'versions',version.id));
    }
    for (const comment of comments.docs) tx.delete(comment.ref);
    for (const like of likes.docs) tx.delete(like.ref);
    if (row.templateKey) tx.delete(doc(db,'catalogReleases',row.releaseId,'tripSources',row.templateKey));
    if (author?.uid) tx.delete(doc(db,'users',author.uid,'privateStoryIndex',id));
    if (versions.size || comments.size || likes.size) return 'pending';
    tx.delete(doc(post,'reactionStats','current'));
    tx.delete(doc(db,'socialOwners',id));
    tx.set(post,{schema:1,status:'removed',removedAt:serverTimestamp(db)});
    return 'complete';
  }, {maxAttempts: 3});
}

// An operator may suppress a bounded fixture account. Auth credentials and
// remaining private owned records are outside this logical disable operation.
export async function disableFixtureAccount(db, uid) {
  if (isAdminFirestore(db)) throw new Error('Account suppression is fixture-only.');
  checkPublishingEnvironment(db);
  if (typeof uid !== 'string' || !uid || uid.includes('/')) throw new Error('Invalid member key');
  const member = doc(db,'members',uid);
  const row = await runTransaction(db, async tx => {
    const current = (await tx.get(member)).data();
    if (current?.enabled !== true || !postKey.test(current.profileId)) return null;
    tx.update(member,{status:'disabling'});
    tx.update(doc(db,'profiles',current.profileId),{freezePublication:true});
    tx.delete(doc(db,'recipientDirectory',current.profileId));
    return current;
  });
  if (!row) return 'unavailable';
  for (const [root, conditions] of [
    [collection(db,'users',uid,'followingProfiles'), []],
    [collectionGroup(db,'followingProfiles'), [where('target','==',row.profileId)]],
  ]) {
    for (;;) {
      const links = await page(root, ...conditions);
      if (links.empty) break;
      const batch = writeBatch(db);
      for (const link of links.docs) batch.delete(link.ref);
      await batch.commit();
    }
  }
  for (const group of ['postComments', 'placeReviewEntries']) {
    for (;;) {
      const authored = await page(collectionGroup(db,group), where('authorId','==',row.profileId));
      if (authored.empty) break;
      const batch = writeBatch(db);
      for (const item of authored.docs) batch.delete(item.ref);
      await batch.commit();
    }
  }
  for (;;) {
    const likes = await page(collectionGroup(db,'postLikes'), where('authorId','==',row.profileId));
    if (likes.empty) break;
    for (const like of likes.docs) {
      const parent = like.ref.parent.parent;
      await runTransaction(db, async tx => {
        if (!(await tx.get(like.ref)).exists()) return;
        const post = (await tx.get(parent)).data();
        const summary = doc(parent,'reactionStats','current');
        const stats = (await tx.get(summary)).data();
        tx.delete(like.ref);
        if (post?.status === 'published' && Number.isSafeInteger(stats?.likes) && stats.likes > 0) {
          tx.update(summary,{likes:stats.likes - 1});
        }
      });
    }
  }
  const posts = await getDocsFromServer(query(collection(db,'posts'), where('authorId','==',row.profileId), limit(41)));
  if (posts.size > 40) throw new Error('Account exceeds bounded fixture suppression');
  return runTransaction(db, async tx => {
    const current = (await tx.get(member)).data();
    if (current?.enabled !== true || current.status !== 'disabling' || current.profileId !== row.profileId) return 'unavailable';
    const targets = [];
    for (const entry of posts.docs) {
      if ((await tx.get(entry.ref)).data()?.status === 'published') targets.push(entry.ref);
    }
    tx.set(member,{enabled:false,profileId:row.profileId,status:'disabled',disabledAt:serverTimestamp(db)});
    tx.set(doc(db,'profiles',row.profileId),{status:'disabled'});
    for (const ref of targets) tx.update(ref,{status:'deletion-pending'});
    return 'suppressed';
  }, {maxAttempts:3});
}

const retention = 7 * 86400000;
const operationIdPattern = /^[A-Za-z0-9]{20}$/;
const authUidPattern = /^[A-Za-z0-9_-]{1,128}$/;
const retentionGroups = [
  ['recoveryJournal', 'issuedAt', true],
  ['tripOperations', 'committedAt', true],
  ['editIntents', 'issuedAt', false],
  ['socialIntents', 'retainedAt', false],
  ['shareIntents', 'retainedAt', false],
  ['socialReceipts', 'committedAt', true],
  ['shareReceipts', 'committedAt', true],
];

/** Bounded global sweep used by the scheduled retention worker. */
export async function pruneExpiredOperations(db, now = Date.now()) {
  checkPublishingEnvironment(db);
  if (!Number.isSafeInteger(now)) throw new TypeError('Expected a millisecond clock');
  const cutoff = now - retention;
  const drops = new Map();
  const retired = new Set();
  let scanned = 0;
  for (const [group, field, timestamp] of retentionGroups) {
    const boundary = timestamp ? new Date(cutoff) : cutoff;
    const expired = await getDocsFromServer(query(
      collectionGroup(db, group),
      where(field, '<', boundary),
      limit(pageSize),
    ));
    scanned += expired.size;
    for (const entry of expired.docs) {
      const [root, uid, collectionName, id, ...extra] = entry.ref.path.split('/');
      if (root !== 'users' || collectionName !== group || extra.length ||
          !authUidPattern.test(uid) || !operationIdPattern.test(id)) continue;
      drops.set(entry.ref.path, entry.ref);
      retired.add(`users/${uid}/retiredOperations/${id}`);
    }
  }
  if (!drops.size) return {scanned, deleted: 0, retired: 0};
  const batch = writeBatch(db);
  for (const path of retired) batch.set(doc(db, path), {retired: true});
  for (const ref of drops.values()) batch.delete(ref);
  await batch.commit();
  return {scanned, deleted: drops.size, retired: retired.size};
}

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
