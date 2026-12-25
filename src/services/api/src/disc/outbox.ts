import type {Firestore,Transaction,DocumentData} from 'firebase-admin/firestore';
import {usesFirebaseEmulators} from '../../lib/firebase-admin.mjs';
import {createHash,randomUUID} from 'node:crypto';
export type Source='post'|'guide';
export const enabled=()=>process.env.TRIPMATE_DISC==='on' && usesFirebaseEmulators() &&
  process.env.GCLOUD_PROJECT==='demo-tripmate-foundation';
// This link is indexed only for erasure of derived records, including orphaned jobs.
export const subject=(uid:string)=>createHash('sha256').update('disc-owner:'+uid).digest('hex');
export const sourceRef=(db:Firestore,kind:Source,id:string)=>db.doc((kind==='post'?'beta2Posts/':'beta2Guides/')+id);
export const itemRef=(db:Firestore,kind:Source,id:string)=>db.doc('discItems/'+kind+'_'+id);
export const jobRef=(db:Firestore,kind:Source,id:string)=>db.doc('discJobs/'+kind+'_'+id);
export const revision=(kind:Source,row:DocumentData)=>kind==='post'?row.revision??0:row.version;
export function permitted(kind:Source,row?:DocumentData):row is DocumentData{
  return !!row && row.visibility==='public' && !row.withdrawn && row.distribute!==false &&
    (kind==='guide'?row.tier==='explore' && !!row.ownerUid:
      !row.albumKey && !row.groupId && !row.guideId && !!row.uid);
}
// Keep an old projection for thumbnail reuse only. Every reader matches the live version.
export function schedule(db:Firestore,tx:Transaction,kind:Source,id:string,row?:DocumentData,now=Date.now(),backfill=false){
  if(!enabled())return;
  const job=jobRef(db,kind,id), item=itemRef(db,kind,id);
  if(!permitted(kind,row)){
    if(kind==='post')tx.delete(db.doc('discJobs/thread_'+id));
    tx.delete(item);
    tx.delete(job);
    return;
  }
  tx.set(job,{kind,id,subject:subject(kind==='post'?row.uid:row.ownerUid),backfill,revision:revision(kind,row),generation:randomUUID(),status:'pending',
    attempts:0,queuedAt:now,due:now+500});
}

// Keep a single wakeup per post during a burst. The caller has already read the source.
export async function scheduleThread(db:Firestore,tx:Transaction,id:string,row:DocumentData,now=Date.now()){
  if(!enabled() || !permitted('post',row))return;
  const ref=db.doc('discJobs/thread_'+id);
  const prior=(await tx.get(ref)).data();
  if(prior && prior.status!=='failed')return;
  tx.set(ref,{kind:'post',id,subject:subject(row.uid),discussion:true,attempts:0,status:'pending',generation:randomUUID(),queuedAt:now,due:now+15000});
}
