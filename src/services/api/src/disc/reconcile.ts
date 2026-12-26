import {FieldPath,type DocumentData,type Firestore,type Transaction} from 'firebase-admin/firestore';
import {entityId} from '@tripmate/api-contract';
import {getFirebaseAdmin} from '../../lib/firebase-admin.mjs';
import {cachedFrames} from './crops.ts';
import {invalidate} from './feed.ts';
import {attachedPhoto,attachmentIds,photoFields,currentPhotos,isolated,live,permitted,sourceRef,subject,type Source} from './outbox.ts';

type Pool='items'|'jobs';
function target(pool:Pool,key:string,row:DocumentData){
  const {kind,id}=row;
  if((kind!=='post' && kind!=='guide') || !entityId.safeParse(id).success)return;
  const prefix=pool==='jobs' && kind==='post' && row.discussion?'thread':kind;
  if(key!==prefix+'_'+id)return;
  return {kind:kind as Source,id:id as string};
}
async function read(db:Firestore,tx:Transaction,paths:Set<string>,fields:string[]){
  const refs=Array.from(paths,path=>db.doc(path));
  const docs=refs.length?await tx.getAll(...refs,{fieldMask:fields}):[];
  return new Map(docs.map(d=>[d.ref.path,d.data()]));
}

// Backfill starts from living sources. This reverse pass also finds physical
// deletions during rollback. It never writes to a source, trial or restriction.
export async function retire(db:Firestore,pool:Pool,epoch:number,limit=10){
  if(!(isolated() || live()) || db!==getFirebaseAdmin().db)throw new Error('DISC cleanup disabled');
  if(!['items','jobs'].includes(pool) || !Number.isSafeInteger(epoch) || epoch<0 ||
    !Number.isInteger(limit) || limit<1 || limit>20)throw new RangeError('cleanup window');
  const checkpoint=db.doc('discCheckpoints/retire-'+pool);
  const result=await db.runTransaction(async tx=>{
    const prior=(await tx.get(checkpoint)).data();
    const idle={done:true,scanned:0,removed:0,skipped:0,trimmed:0};
    if(prior && (prior.epoch>epoch || (prior.epoch===epoch && prior.done)))return idle;
    if(prior && epoch>prior.epoch && !prior.done)throw new Error('unfinished cleanup');
    let query=db.collection(pool==='items'?'discItems':'discJobs').orderBy(FieldPath.documentId()).limit(limit);
    if(prior?.epoch===epoch && prior.after)query=query.startAfter(prior.after);
    const page=await tx.get(query.select('kind','id','discussion','subject','owner','photos','summary.cover','image','cropKey'));
    const entries=page.docs.flatMap(doc=>{
      const row=doc.data(),key=target(pool,doc.id,row);
      return key?[{ref:doc.ref,row,...key,path:sourceRef(db,key.kind,key.id).path}]:[];
    });
    const sources=await read(db,tx,new Set(entries.map(e=>e.path)),
      ['uid','ownerUid','visibility','withdrawn','editorialCode','coverExpires','moderationUntil','distribute','albumKey','groupId','guideId','tier','mediaIds']);
    const paths=new Set<string>();
    const remove=new Set<string>();
    let skipped=page.size-entries.length;
    const candidates=entries.flatMap(({ref,row,kind,id,path})=>{
      const source=sources.get(path);
      if(!permitted(kind,source)){remove.add(ref.path);return []}
      const owner=kind==='post'?source.uid:source.ownerUid;
      const ids=attachmentIds(kind,source);
      if(!entityId.safeParse(owner).success || !ids){skipped++;return []}
      if(pool==='items'?row.owner!==owner:row.subject && row.subject!==subject(owner)){
        remove.add(ref.path);return [];
      }
      paths.add('members/'+owner);
      for(const key of ids)paths.add('beta2Media/'+key);
      return [{ref,row,id,owner,ids}];
    });
    const live=await read(db,tx,paths,['enabled','status',...photoFields]);
    let trimmed=0;
    for(const {ref,row,id,owner,ids} of candidates){
      const author=live.get('members/'+owner);
      const media=new Map(ids.map(key=>[key,live.get('beta2Media/'+key)]));
      if(author?.enabled!==true || author.status==='disabling' || ids.some(key=>!attachedPhoto(media.get(key),id,owner))){
        remove.add(ref.path);
      }else if(pool==='items' && !currentPhotos(row,media)){
        // Drop all scores, order keys, generation and old cover. The worker can
        // reuse only frames still attached to this same live source and owner.
        const photos=cachedFrames(row.photos??[],row.summary?.cover,row.image,row.cropKey)
          .filter(photo=>media.get(photo.id)?.sha256===photo.checksum && media.has(photo.id));
        if(!photos.length)remove.add(ref.path);
        else{
          tx.set(ref,{kind:row.kind,id,owner,photos});
          trimmed++;
        }
      }
    }
    for(const entry of entries)if(remove.has(entry.ref.path))tx.delete(entry.ref);
    const done=page.size<limit;
    tx.set(checkpoint,{epoch,after:done?null:page.docs.at(-1)!.id,done});
    return {done,scanned:page.size,removed:remove.size,skipped,trimmed};
  });
  if((result.removed || result.trimmed) && pool==='items')invalidate(db);
  return result;
}
