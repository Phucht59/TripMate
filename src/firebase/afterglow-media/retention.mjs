import { collectionGroup, getDocsFromServer, limit, orderBy, query, runTransaction, where } from 'firebase/firestore';
import { checkPublishingEnvironment } from '../publish-b09.mjs';
import { assetPattern, removeImage } from './storage.mjs';

const eligible = new Set(['uploading', 'ready', 'retired', 'deleting']);

export async function cleanExpiredMedia(db, { now = Date.now(), dryRun = true } = {}) {
  checkPublishingEnvironment(db);
  if (!Number.isSafeInteger(now)) throw new TypeError('Expected a millisecond clock');
  const candidates = await getDocsFromServer(query(collectionGroup(db, 'v5Media'),
    where('expiresAt', '<=', now), orderBy('expiresAt'), limit(16)));
  let matched = 0;
  let removed = 0;
  for (const entry of candidates.docs) {
    const [root, uid, group, id, ...extra] = entry.ref.path.split('/');
    if (root !== 'users' || group !== 'v5Media' || !assetPattern.test(id) ||
        extra.length || !eligible.has(entry.data().status)) continue;
    matched++;
    if (dryRun) continue;
    const claimed = await runTransaction(db, async transaction => {
      const row = (await transaction.get(entry.ref)).data();
      if (!row || !eligible.has(row.status) ||
          !Number.isSafeInteger(row.expiresAt) || row.expiresAt > now) return null;
      if (row.status !== 'deleting') transaction.update(entry.ref, { status: 'deleting' });
      return {kind: row.kind};
    });
    if (!claimed) continue;
    await removeImage(uid, id, claimed.kind);
    await runTransaction(db, async transaction => {
      const row = (await transaction.get(entry.ref)).data();
      if (row?.status === 'deleting') transaction.delete(entry.ref);
    });
    removed++;
  }
  return { dryRun, matched, removed };
}
