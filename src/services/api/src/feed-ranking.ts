import {FieldPath,type Firestore} from 'firebase-admin/firestore';
import type {z} from 'zod';
import type {post} from '@tripmate/api-contract/social';
import {pageSize} from '@tripmate/api-contract';
import {catalog} from './catalog.ts';
import {type PageReader} from './page-reader.ts';

export type FeedPost=z.infer<typeof post>;
export function rankedFeed(){
  return process.env.TRIPMATE_RANKED_FEED!=='off';
}

// The caller has already checked visibility, author and block rules.
// Preserve a raw page boundary during a multi-page restore. Never move
// anything between two Firestore cursors.
export function arrangePage(rows:FeedPost[],saved:ReadonlySet<string>,now:number,followed:ReadonlySet<string>=new Set()){
  const candidates=rows.map((row,index)=>{
    const places=row.placeIds.filter(id=>catalog.has(id)||row.placeHints?.some(place=>place.id===id));
    const following=followed.has(row.author.handle);
    const familiar=places.some(id=>saved.has(id));
    const recent=Math.max(0,1-Math.max(0,now-row.createdAt)/(14*86400000));
    const useful=!!row.trip || !!places.length && (row.purpose==='review' || row.body.trim().length>=45);
    const timely=row.purpose==='question' && now-row.createdAt<72*36e5;
    const value=recent*2+(familiar?1.2:0)+(following? .66:0)+(useful? .8:0)+(timely? .42:0)+
      (places.length? .35:0)-(row.canDelete? .9:0);
    return {row,index,places,value,familiar,useful,following};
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
    const {row,places,familiar,useful,following}=candidates.shift()!;
    const author=row.author.handle;
    const freshPlace=result.length>0 && places.some(id=>!seen.has(id));
    result.push({...row,feedHint:familiar?'saved':following?'following':freshPlace?'variety':useful?'experience':'recent'});
    authors.set(author,(authors.get(author)??0)+1);
    for(const id of places)seen.set(id,(seen.get(id)??0)+1);
  }
  return result;
}

export async function rankFeed(db:Firestore,reader:PageReader,uid:string|undefined,rows:(FeedPost|null)[],signal?:AbortSignal,authorIds:ReadonlyMap<string,string>=new Map()){
  const account=uid?db.doc('beta2Accounts/'+uid):undefined;
  // Two projections per page at most. The cursor and its access checks
  // stay authoritative even when the reader has thousands of follows.
  const bounded=async (collection:'following'|'saved',values:string[])=>{
    const ids=[...new Set(values)].slice(0,pageSize);
    if(!account || !ids.length)return new Set<string>();
    const query=account.collection(collection).where(FieldPath.documentId(),'in',ids);
    const result=await (collection==='saved'?query.select('kind','id'):query.select()).get();
    return new Set(result.docs.filter(doc=>collection==='following'||(doc.get('kind')==='place'&&doc.get('id')===doc.id)).map(doc=>doc.id));
  };
  const screened=Promise.all(rows.map(async row=>{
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
  const ids=rows.flatMap(row=>row?.placeHints?.map(place=>place.id)??[]);
  const [allowed,saved,following]=await Promise.all([screened,bounded('saved',ids),
    bounded('following',rows.flatMap(row=>row&&!row.canDelete&&authorIds.has(row.id)?[authorIds.get(row.id)!]:[]))]);
  signal?.throwIfAborted();
  const followed=new Set(allowed.flatMap(row=>row&&following.has(authorIds.get(row.id)??'')?[row.author.handle]:[]));
  const now=Date.now(),result:FeedPost[]=[];
  for(let i=0;i<allowed.length;i+=pageSize){
    const page=allowed.slice(i,i+pageSize).filter(row=>row!==null);
    result.push(...arrangePage(page,saved,now,followed));
  }
  return result;
}
