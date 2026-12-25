import { getFirebaseAdmin,usesFirebaseEmulators } from './lib/firebase-admin.mjs';

const [action, uid, evidence] = process.argv.slice(2);
if (!['begin', 'complete'].includes(action) || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid ?? '') ||
    (action === 'complete' && !/^[a-zA-Z0-9_-]{6,100}$/.test(evidence ?? ''))) {
  throw new Error('Usage: privacy-operator.ts begin <uid> | complete <uid> <approved-erasure-record-id>');
}
const { auth, db } = getFirebaseAdmin();
if (action === 'complete') {
  let authGone = false;
  try { await auth.getUser(uid); } catch (error) {
    if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'auth/user-not-found') throw error;
    authGone = true;
  }
  if (!authGone) throw new Error('The Firebase Auth account still exists.');
}

// Serving can be disabled while derived data from a prior emulator run still exists.
const isolated=usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation';
const discovery=action==='begin' && isolated;
const request = db.doc(`accountDeletionRequests/${uid}`);
const member = db.doc(`members/${uid}`);
await db.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
  const [entry, membership, account] = await tx.getAll(request, member, db.doc(`beta2Accounts/${uid}`));
  const record = entry.data() as { status?: string; receiptId?: string } | undefined;
  if (!record) throw new Error('No verified request exists.');
  const target = action === 'begin' ? 'processing' : 'completed';
  if (record.status === target) {
    if(discovery && !entry.get('discoveryCleanup'))tx.update(request,{discoveryCleanup:'pending'});
    return;
  }
  if (action === 'begin') {
    if (record.status !== 'requested') throw new Error('Only a requested deletion can enter processing.');
    if (membership.exists) tx.update(member, { enabled: false, status: 'disabling' });
  } else {
    if (record.status !== 'processing') throw new Error('Begin processing before recording completion.');
    if (entry.get('discoveryCleanup')==='pending' || (isolated && entry.get('discoveryCleanup')!=='done')) throw new Error('Finish discovery cleanup before recording completion.');
    if (account.exists || membership.exists) throw new Error('Remove the account records before recording completion.');
  }
  tx.update(request, { status: target, updatedAt: Date.now(), ...(discovery?{discoveryCleanup:'pending'}:{}), ...(evidence ? { evidence } : {}) });
  if (record.receiptId) tx.set(db.doc(`beta2DeletionStatus/${record.receiptId}`), { status: target });
});
if (discovery) {
  const {eraseDiscovery}=await import('./src/disc/privacy.ts');
  await eraseDiscovery(db,uid);
}
console.log(action === 'begin' ? 'Deletion is processing.' : 'Deletion is complete.');
