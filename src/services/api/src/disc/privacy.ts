import {FieldPath,FieldValue,type Firestore,type Transaction} from 'firebase-admin/firestore';
import {getFirebaseAdmin} from '../../lib/firebase-admin.mjs';
import {isolated,live,itemRef,permitted,queueRecount,subject} from './outbox.ts';
import {feedbackKey} from './exchange.ts';
import {expiryQueue} from '../recommendation/expiry.ts';

// Invoked after the operator disables an account. Re-run from begin after
// interruption. Only derived DISC records are removed, never the source.
export async function eraseDiscovery(db:Firestore,uid:string){
  if(!(isolated() || live()) || db!==getFirebaseAdmin().db || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid))throw new Error('Isolated DISC only');
  const member=db.doc('members/'+uid);
  const request=db.doc('accountDeletionRequests/'+uid);
  const gate=async(tx:Transaction)=>{
    const [status,record]=await tx.getAll(request,member);
    if(status.get('status')!=='processing' || (record.exists &&
      (record.get('enabled')!==false || record.get('status')!=='disabling')))throw new Error('Disable before erasing discovery');
  };
  const account=db.doc('beta2Accounts/'+uid);
  const settings=account.collection('settings').doc('discovery');
  const personal=db.doc('discFeedback/'+feedbackKey(uid));
  await db.runTransaction(async tx=>{
    await gate(tx);
    const [pref,receipt]=await tx.getAll(settings,personal);
    if(receipt.exists)tx.delete(personal);
    tx.delete(db.doc('discCheckpoints/interest_'+feedbackKey(uid)));
    tx.delete(account.collection('settings').doc('community'));
    // Retain erasure of historical survey data on account deletion.
    tx.delete(db.collection('beta2Volunteers').doc(uid));
    tx.delete(db.collection(expiryQueue).doc(uid));
    if(pref.exists && (pref.get('learning') || pref.get('discExpiry')!=null))
      tx.update(settings,{learning:FieldValue.delete(),discExpiry:FieldValue.delete()});
  });
  const batch=20;
  const owner=subject(uid);
  for(const name of ['discItems','discJobs','discRestrictions','discTrials']){
    const query=db.collection(name).where(name==='discItems'?'owner':'subject','==',name==='discItems'?uid:owner).limit(batch);
    for(;;){
      const count=await db.runTransaction(async tx=>{
        await gate(tx);
        const rows=await tx.get(query);
        for(const row of rows.docs)tx.delete(row.ref);
        return rows.size;
      });
      if(count<batch)break;
    }
  }
  // Refresh only the affected conversations via the existing comment index.
  // No other users' text or preferences are copied to the erasure record.
  let after='';
  for(;;){
    let query=account.collection('exportEntries').where('kind','==','comments').orderBy(FieldPath.documentId()).limit(batch);
    if(after)query=query.startAfter(after);
    const page=await query.select('path').get();
    const ids=new Set<string>();
    for(const d of page.docs){
      const match=/^beta2Posts\/([A-Za-z0-9_-]{1,128})\/comments\/[^/]+$/.exec(d.get('path'));
      if(match)ids.add(match[1]);
    }
    for(const id of ids){
      await db.runTransaction(async tx=>{
        await gate(tx);
        const row=(await tx.get(db.doc('beta2Posts/'+id))).data();
        if(!permitted('post',row) || row.uid===uid)return;
        const projection=itemRef(db,'post',id);
        const [item,author]=await tx.getAll(projection,db.doc('members/'+row.uid));
        if(!item.exists || item.get('owner')!==row.uid || author.get('enabled')!==true || author.get('status')==='disabling')return;
        await queueRecount(db,tx,id,row);
        if(item.get('discussion'))tx.update(projection,{discussion:null});
      });
    }
    if(page.size<batch)break;
    after=page.docs.at(-1)!.id;
  }
  await db.runTransaction(async tx=>{
    await gate(tx);
    tx.update(request,{discoveryCleanup:'done'});
  });
}
