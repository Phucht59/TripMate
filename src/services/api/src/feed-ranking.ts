import type {Firestore} from 'firebase-admin/firestore';
import type {z} from 'zod';
import type {post} from '@tripmate/api-contract/social';
import {pageSize} from '@tripmate/api-contract';
import {catalog} from './catalog.ts';
import {type PageReader} from './page-reader.ts';

export type FeedPost=z.infer<typeof post>;
export function rankedFeed(){
  return process.env.TRIPMATE_RANKED_FEED==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

// The caller has already checked visibility, author and block rules.
// Preserve a raw page boundary during a multi-page restore. Never move
// anything between two Firestore cursors.
export function arrangePage(rows:FeedPost[],saved:ReadonlySet<string>,now:number){
  const candidates=rows.map((row,index)=>{
    const places=row.placeIds.filter(id=>catalog.has(id));
    const familiar=places.some(id=>saved.has(id));
    const recent=Math.max(0,1-Math.max(0,now-row.createdAt)/(14*86400000));
    const useful=!!row.trip || !!places.length && (row.purpose==='review' || row.body.trim().length>=45);
    const value=recent*2+(familiar?1.2:0)+(useful?0.8:0)+(places.length ? .35 : 0);
    return {row,index,places,value,familiar,useful};
  });
  const result:FeedPost[]=[];
  const authors=new Map<string,number>();
  const seen=new Map<string,number>();
  function score(item:typeof candidates[number]){
    const author=item.row.author.handle;
    const immediate=result.at(-1)?.author.handle===author;
    const repetitions=Math.max(0,...item.places.map(id=>seen.get(id)??0));
    return item.value-(immediate?5:0)-Math.min(2,authors.get(author)??0)*.55-Math.min(3,repetitions)*.6;
  }
  while(candidates.length){
    candidates.sort((a,b)=>score(b)-score(a) || a.index-b.index);
    const {row,places,familiar,useful}=candidates.shift()!;
    const author=row.author.handle;
    const freshPlace=result.length>0 && places.some(id=>!seen.has(id));
    result.push({...row,feedHint:familiar?'saved':freshPlace?'variety':useful?'experience':'recent'});
    authors.set(author,(authors.get(author)??0)+1);
    for(const id of places)seen.set(id,(seen.get(id)??0)+1);
  }
  return result;
}

export async function rankFeed(db:Firestore,reader:PageReader,uid:string|undefined,rows:(FeedPost|null)[],signal?:AbortSignal){
  const allowed=await Promise.all(rows.map(async row=>{
    if(!row || (row.kind==='trip' && !row.trip) || (row.kind==='status' && !row.body.trim()))return null;
    if(row.kind==='photo'){
      const files=await reader.getAll(...row.mediaIds.map(id=>db.doc('beta2Media/'+id)));
      if(!files.length || files.some(file=>{
        const record=file.data();
        return !record || record.postId!==row.id || record.removedAt || record.retiring;
      }))return null;
    }
    return row;
  }));
  signal?.throwIfAborted();
  // Only the current reader's saves for canonical public places among the
  // remaining candidates. No trip, visit, finance or location history reads.
  const ids=[...new Set(allowed.flatMap(row=>row?.placeIds??[]))].filter(id=>catalog.has(id));
  const saved=new Set<string>();
  if(uid && ids.length){
    const docs=await reader.getAll(...ids.map(id=>db.doc('beta2Accounts/'+uid+'/saved/'+id)));
    for(const doc of docs)if(doc.get('kind')==='place' && doc.get('id')===doc.id)saved.add(doc.id);
  }
  signal?.throwIfAborted();
  const now=Date.now(),result:FeedPost[]=[];
  for(let i=0;i<allowed.length;i+=pageSize){
    const page=allowed.slice(i,i+pageSize).filter(row=>row!==null);
    result.push(...arrangePage(page,saved,now));
  }
  return result;
}
