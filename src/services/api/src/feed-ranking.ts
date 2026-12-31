import {FieldPath,type Firestore} from 'firebase-admin/firestore';
import type {z} from 'zod';
import type {post} from '@tripmate/api-contract/social';
import {pageSize} from '@tripmate/api-contract';
import {catalog} from './catalog.ts';
import {type PageReader} from './page-reader.ts';
import {attachedPairs} from './list-proofs.ts';
import {mixWindow} from './recommendation/community-window.ts';
import {affinity} from './recommendation/interests.ts';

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

export async function rankFeed(db:Firestore,reader:PageReader,uid:string|undefined,rows:(FeedPost|null)[],signal?:AbortSignal,
  authorIds:ReadonlyMap<string,string>=new Map(),width:number=pageSize,following:ReadonlySet<string>=new Set()){
  const account=uid?db.doc('beta2Accounts/'+uid):undefined;
  // Only query the current window's authors and place links. A restore
  // resolves each window independently to preserve normal scrolling order.
  const savedPlaces=async (values:string[])=>{
    const ids=[...new Set(values)].slice(0,width);
    if(!account || !ids.length)return new Set<string>();
    const matches=await Promise.all(Array.from({length:Math.ceil(ids.length/30)},async(_,i)=>{
      const query=account.collection('saved').where(FieldPath.documentId(),'in',ids.slice(i*30,i*30+30));
      const result=await query.select('kind','id').get();
      return result.docs.filter(doc=>doc.get('kind')==='place'&&doc.get('id')===doc.id).map(doc=>doc.id);
    }));
    return new Set(matches.flat());
  };
  // Keep guest requests on the existing small parallel metadata read.
  const grouped = uid && reader.checks?.byline && process.env.TRIPMATE_MEDIA_PROOFS!=='off'
    ? attachedPairs(db,reader,rows.flatMap(row=>row?.kind==='photo'
      ? row.mediaIds.map(id=>({ref:db.doc('beta2Media/'+id),postId:row.id})):[]))
    : undefined;
  const screened=Promise.all(rows.map(async row=>{
    if(!row || (row.kind==='trip' && !row.trip) || (row.kind==='status' && !row.body.trim()))return null;
    if(row.kind==='photo'){
      if(grouped){
        const links=await grouped;
        return row.mediaIds.length && row.mediaIds.every(id=>links.get('beta2Media/'+id)===row.id) ? row : null;
      }
      const files=await reader.getAll(...row.mediaIds.map(id=>db.doc('beta2Media/'+id)));
      if(!files.length || files.some(file=>{
        const record=file.data();
        return !record || record.postId!==row.id || record.removedAt || record.retiring;
      }))return null;
    }
    return row;
  }));
  signal?.throwIfAborted();
  // The smaller anonymous window and the member window both use M9.
  // A standard page is the explicit rollback to the original ranker.
  const weighted=width!==pageSize;
  const profile=weighted && account?reader.get(account.collection('settings').doc('community')):undefined;
  const requests=Array.from({length:Math.ceil(rows.length/width)},async (_,i)=>{
    const window=rows.slice(i*width,(i+1)*width);
    // Give the first resolved place of each post an equal chance under
    // the read cap, even when the first row is an eight-stop itinerary.
    const places=window.map(row=>row?.placeHints?.map(h=>h.id)??[]);
    const ids=weighted?[...places.flatMap(list=>list.slice(0,1)),...places.flat()]:places.flat();
    return savedPlaces(ids);
  });
  const identity=weighted && account && process.env.TRIPMATE_COMMUNITY_HEAD!=='off'?reader.get(account):undefined;
  const [allowed,settings,signals,member]=await Promise.all([screened,profile,Promise.all(requests),identity]);
  const declared=member?.get('tastes');
  const tastes=member && settings?.get('enabled')!==false ? new Set<string>(Array.isArray(declared)?declared.slice(0,5):[]):undefined;
  signal?.throwIfAborted();
  const now=Date.now(),result:FeedPost[]=[];
  const interests=settings?.get('enabled')===true?affinity(settings.get('buckets'),now):undefined;
  for(const [i,saved] of signals.entries()){
    const page=allowed.slice(i*width,(i+1)*width).filter(row=>row!==null);
    const followed=new Set(page.flatMap(row=>following.has(authorIds.get(row.id)??'')?[row.author.handle]:[]));
    result.push(...(weighted?mixWindow(page,{saved,now,following:followed,interests,tastes,guest:!uid && process.env.TRIPMATE_COMMUNITY_HEAD!=='off'}):arrangePage(page,saved,now,followed)));
  }
  return result;
}
