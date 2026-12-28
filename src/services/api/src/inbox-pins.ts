import { FieldPath, type DocumentSnapshot, type Firestore, type Transaction } from 'firebase-admin/firestore';
import { pageSize } from '@tripmate/api-contract';
import { ApiError } from './http.ts';

// Only a member may read their own account signal. Never put conversation
// names, participants or message content here. All display data is authorized
// again against the same snapshot as the caller's directory page.
export function pinState(account: DocumentSnapshot) {
  const value = account.get('inboxPins');
  const revision: number = Number.isSafeInteger(value?.revision) ? value.revision : 0;
  const ids: string[] = Array.isArray(value?.ids) ? value.ids : [];
  return { revision, ids };
}

// A bounded recency overlay keeps existing pointers and the realtime
// {box:'main'} rules intact. No timestamps, sender IDs or previews are
// copied into the profile. Older rooms keep their stable directory order.
const recentLimit = pageSize * 4;
function recentState(account: DocumentSnapshot) {
  const value = account.get('inboxRecent');
  const revision: number = Number.isSafeInteger(value?.revision) ? value.revision : 0;
  const ids: string[] = Array.isArray(value?.ids) ? value.ids.slice(0, recentLimit) : [];
  return { revision, ids };
}

export function recordActivity(tx: Transaction, account: DocumentSnapshot, threadId: string) {
  if (!account.exists) return;
  const { revision, ids } = recentState(account);
  // A burst in the already leading room must not invalidate other pages.
  if (ids[0] === threadId) return;
  tx.update(account.ref, { inboxRecent: {
    revision: revision + 1, ids: [threadId, ...ids.filter(id => id !== threadId)].slice(0, recentLimit),
  } });
}

export function clearPin(tx: Transaction, account: DocumentSnapshot, threadId: string) {
  const { revision, ids } = pinState(account);
  if (ids.includes(threadId)) {
    tx.update(account.ref, { inboxPins: { revision: revision + 1, ids: ids.filter(id => id !== threadId) } });
  }
  const recent = recentState(account);
  if (recent.ids.includes(threadId)) {
    tx.update(account.ref, { inboxRecent: {
      revision: recent.revision + 1, ids: recent.ids.filter(id => id !== threadId),
    } });
  }
}

// The normal query stays on the existing box + document ID index. A pinned
// room may be arbitrarily far down that index. Never scan up to its position.
export async function pinPage(store: Firestore, tx: Transaction, uid: string, cursor?: string, size = pageSize) {
  const account = await tx.get(store.doc('beta2Accounts/' + uid));
  const { revision, ids: pins } = pinState(account);
  const { revision: activityRevision, ids: recent } = recentState(account);
  const included = new Set(pins);
  const leading = new Set([...pins, ...recent]);
  const ids = [...leading];
  const version = revision + '_' + activityRevision + '_';
  const meta = { included, revision, activityRevision };
  const token = cursor?.match(/^pins_(\d+_\d+_)(\d+)$/);
  const directory = cursor?.match(/^rooms_(\d+_\d+_)([A-Za-z0-9_-]+)$/);
  // Pin changes and activity invalidate either phase, but only pin changes
  // invalidate edits to pin preferences.
  if (cursor && (token ?? directory)?.[1] !== version)
    throw new ApiError(409, 'inbox-pins-changed');
  const start = token ? Number(token[2]) : cursor ? ids.length : 0;
  const result = ids.slice(start, start + size);
  if (start + size < ids.length) {
    return { ids: result, ...meta, nextCursor: 'pins_' + version + (start + size) };
  }
  let query = store.collection('beta2Accounts/' + uid + '/threads').where('box', '==', 'main').orderBy(FieldPath.documentId());
  if (directory) query = query.startAfter(directory[2]);
  // A bounded lookahead absorbs duplicates without an unbounded scan.
  // When the entire directory is pinned, stop after the last pin.
  const limit = size - result.length + 1 + Math.min(ids.length, recentLimit + pageSize);
  const { docs } = await tx.get(query.limit(limit));
  let after = directory?.[2];
  for (const doc of docs) {
    if (!leading.has(doc.id)) {
      if (result.length === size) {
        const nextCursor = after ? 'rooms_' + version + after : 'pins_' + version + ids.length;
        return { ids: result, ...meta, nextCursor };
      }
      result.push(doc.id);
    }
    after = doc.id;
  }
  const nextCursor = docs.length === limit && after ? 'rooms_' + version + after : null;
  return { ids: result, ...meta, nextCursor };
}
