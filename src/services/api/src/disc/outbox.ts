import {entityId} from '@tripmate/api-contract';
import type {Firestore,Transaction,DocumentData} from 'firebase-admin/firestore';
import {usesFirebaseEmulators} from '../../lib/firebase-admin.mjs';
import {createHash,randomUUID} from 'node:crypto';
export type Source='post'|'guide';
export const isolated=()=>usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation';
// Online read-only releases keep their previous path unless the full pipeline is explicitly packaged.
export const hosted=()=>process.env.TRIPMATE_DISC_READ==='on' && process.env.TRIPMATE_ENV==='production' &&
  process.env.TRIPMATE_FIREBASE_PROJECT==='tripmate-518b6' && !usesFirebaseEmulators();
export const live=()=>hosted() && process.env.TRIPMATE_DISC==='on' && process.env.VERCEL_ENV==='production' &&
  process.env.TRIPMATE_MEDIA_BUCKET==='tripmate-private' && !process.env.FIRESTORE_EMULATOR_HOST &&
  !process.env.FIREBASE_AUTH_EMULATOR_HOST && /^[a-f0-9]{64}$/.test(process.env.TRIPMATE_DISC_TICKETS??'');
export const enabled=()=>live() || (process.env.TRIPMATE_DISC==='on' && isolated());
// This link is indexed only for erasure of derived records, including orphaned jobs.
export const subject=(uid:string)=>createHash('sha256').update('disc-owner:'+uid).digest('hex');
export const sourceRef=(db:Firestore,kind:Source,id:string)=>db.doc((kind==='post'?'beta2Posts/':'beta2Guides/')+id);
export const itemRef=(db:Firestore,kind:Source,id:string)=>db.doc('discItems/'+kind+'_'+id);
export const jobRef=(db:Firestore,kind:Source,id:string)=>db.doc('discJobs/'+kind+'_'+id);
export const revision=(kind:Source,row:DocumentData)=>kind==='post'?row.revision??0:row.version;
export function permitted(kind:Source,row?:DocumentData):row is DocumentData{
  return !!row && (!row.editorialCode || row.coverExpires>Date.now()) && row.visibility==='public' && !row.withdrawn && !(row.moderationUntil>Date.now()) && row.distribute!==false &&
    (kind==='guide'?row.tier==='explore' && !!row.ownerUid:
      !row.albumKey && !row.groupId && !row.guideId && !!row.uid && !!attachmentIds(kind,row));
}
export const photoFields=['scope','postId','uid','retiring','removedAt','memoryId','bookingId','storyId','sha256'];
// Public posts have at most five attachments. Trip albums are separate sources.
export function attachmentIds(kind:Source,source:DocumentData):string[]|undefined{
  const ids=kind==='post'?source.mediaIds??[]:[];
  return Array.isArray(ids) && ids.length<=5 && new Set(ids).size===ids.length && ids.every(id=>entityId.safeParse(id).success)?ids:undefined;
}
export function attachedPhoto(asset:DocumentData|undefined,id:string,owner:string):asset is DocumentData{
  return !!asset && asset.scope==='post' && asset.postId===id && asset.uid===owner &&
    !asset.retiring && !asset.removedAt && !asset.memoryId && !asset.bookingId && !asset.storyId && !!asset.sha256;
}
export function currentPhotos(projection:DocumentData,media:Map<string,DocumentData|undefined>){
  const cover=projection.summary?.cover;
  return (!cover || (media.has(cover) && media.get(cover)?.sha256===projection.image)) &&
    (projection.photos??[]).every((photo:DocumentData)=>media.has(photo.id) && media.get(photo.id)?.sha256===photo.checksum);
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
  if(enabled())await queueRecount(db,tx,id,row,now);
}

// Account erasure must retire prior discussion counts even during rollback.
// The ordinary worker only runs again when discovery is explicitly enabled.
export async function queueRecount(db:Firestore,tx:Transaction,id:string,row:DocumentData,now=Date.now()){
  if(!(isolated() || live()) || !permitted('post',row))return;
  const ref=db.doc('discJobs/thread_'+id);
  const prior=(await tx.get(ref)).data();
  if(prior && prior.status!=='failed')return;
  tx.set(ref,{kind:'post',id,subject:subject(row.uid),discussion:true,attempts:0,status:'pending',generation:randomUUID(),queuedAt:now,due:now+15000});
}
