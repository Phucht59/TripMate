import {FieldValue,type Firestore} from 'firebase-admin/firestore';
import {activeBuckets,type Bucket} from './interests.ts';

export const expiryQueue='beta2CommunityExpiry';
export const dueAt=(buckets:Bucket[])=>buckets.length?(buckets[0].day+30)*86_400_000:undefined;

// The read path enforces the same age cutoff immediately. This daily bounded
// cleanup also removes expired scores for people who never open the app again.
// Each queue row stores only a due time. No content or event log is retained.
export async function sweepCommunity(db:Firestore,now=Date.now()){
  const batch=32;
  let cleaned=0;
  for(let i=0;i<4;i++){
    const count=await db.runTransaction(async tx=>{
      const due=await tx.get(db.collection(expiryQueue).where('due','<=',now).limit(batch));
      if(due.empty)return 0;
      const settings=await tx.getAll(...due.docs.map(entry=>db.doc('beta2Accounts/'+entry.id+'/settings/community')));
      settings.forEach((doc,index)=>{
        const active=doc.get('enabled')===true?activeBuckets(doc.get('buckets'),now):[];
        const next=dueAt(active);
        const entry=due.docs[index].ref;
        if(next)tx.set(entry,{due:next});
        else tx.delete(entry);
        if(doc.exists){
          const recent=doc.get('receipts');
          const receipts=Array.isArray(recent)?recent.filter(row=>row?.at>now-86_400_000):[];
          tx.update(doc.ref,{buckets:next?active:FieldValue.delete(),receipts:receipts.length?receipts:FieldValue.delete()});
        }
      });
      return due.size;
    });
    cleaned+=count;
    if(count<batch)break;
  }
  return cleaned;
}
