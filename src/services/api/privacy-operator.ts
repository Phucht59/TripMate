import { getFirebaseAdmin } from './lib/firebase-admin.mjs';
import { isolated,live } from './src/disc/outbox.ts';

const [action, uid, evidence] = process.argv.slice(2);
if (!['begin', 'complete'].includes(action) || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid ?? '') ||
    (action === 'complete' && !/^[a-zA-Z0-9_-]{6,100}$/.test(evidence ?? ''))) {
  throw new Error('Usage: privacy-operator.ts begin <uid> | complete <uid> <approved-erasure-record-id>');
}
const { auth, db, projectId } = getFirebaseAdmin();
// Never start an irreversible live transition under a partial or wrong deployment
// configuration. A verified processing request can resume after interruption.
const needsDiscovery=isolated() || projectId==='tripmate-518b6';
if(projectId==='tripmate-518b6' && !live())throw new Error('Use the verified production Discovery runtime.');
if (action === 'complete') {
  let authGone = false;
  try { await auth.getUser(uid); } catch (error) {
    if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'auth/user-not-found') throw error;
    authGone = true;
  }
  if (!authGone) throw new Error('The Firebase Auth account still exists.');
}

const discovery=action==='begin' && needsDiscovery;
const request = db.doc(`accountDeletionRequests/${uid}`);
const member = db.doc(`members/${uid}`);
const cleanup=await db.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
  const [entry, membership, account] = await tx.getAll(request, member, db.doc(`beta2Accounts/${uid}`));
  const record = entry.data() as { status?: string; receiptId?: string } | undefined;
  if (!record) throw new Error('No verified request exists.');
  const target = action === 'begin' ? 'processing' : 'completed';
  if (record.status === target) {
    if(!discovery || entry.get('discoveryCleanup')==='done')return false;
    if(!entry.get('discoveryCleanup'))tx.update(request,{discoveryCleanup:'pending'});
    return true;
  }
  if (action === 'begin') {
    if (record.status !== 'requested') throw new Error('Only a requested deletion can enter processing.');
    if (membership.exists) tx.update(member, { enabled: false, status: 'disabling' });
  } else {
    if (record.status !== 'processing') throw new Error('Begin processing before recording completion.');
    if (entry.get('discoveryCleanup')==='pending' || (needsDiscovery && entry.get('discoveryCleanup')!=='done')) return 'await-cleanup' as const;
    if (account.exists || membership.exists) throw new Error('Remove the account records before recording completion.');
  }
  tx.update(request, { status: target, updatedAt: Date.now(), ...(discovery?{discoveryCleanup:'pending'}:{}), ...(evidence ? { evidence } : {}) });
  if (record.receiptId) tx.set(db.doc(`beta2DeletionStatus/${record.receiptId}`), { status: target });
  return discovery;
});
if(cleanup==='await-cleanup')throw new Error('Finish discovery cleanup before recording completion.');
if (cleanup) {
  const {eraseDiscovery}=await import('./src/disc/privacy.ts');
  await eraseDiscovery(db,uid);
}
console.log(action === 'begin' ? 'Deletion is processing.' : 'Deletion is complete.');
