import {randomUUID} from 'node:crypto';
import {createRoute,z} from '@hono/zod-openapi';
import type {DocumentData,DocumentReference,Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer,entityId,pageQuery} from '@tripmate/api-contract';
import {albumEntry,cardCheckIn,cardMemory,cardSource,cardDesign,memoryKind,postcardView,postcardWrite,
  type CardDesign,type PostcardView} from '@tripmate/api-contract/journey';
import {handle,pageOf} from '@tripmate/api-contract/social';
import {acknowledgement,digest,writeKey} from './accounts.ts';
import {knownPlace} from './world.ts';
import {readPost,readPage,enabledAuthor} from './community.ts';
import {postcardVisit} from './footprints.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {pageReader,type PageReader} from './page-reader.ts';
import {cleanWebp} from './media.ts';
import {hydrateMemories,memoryPage} from './postcard-memories.ts';

const missing=()=>new ApiError(404,'unavailable');
const conflict=()=>new ApiError(409,'conflict');
type Source=z.infer<typeof cardSource>;
const stamps=(store:Firestore,uid:string)=>store.collection('beta2Accounts/'+uid+'/checkIns');
const stampKey=(uid:string,token:string)=>digest(['stamp',uid,token]);
const artworkRef=(store:Firestore,uid:string,{kind,id}:Source)=>store.doc('beta2Accounts/'+uid+'/postcards/'+kind+'-'+id);
// Both document paths are known for an authenticated owner's direct stamp.
// Coalesce them in this transaction, without caching access across requests.
const stampPair=(store:Firestore,uid:string,id:string)=>[
  stamps(store,uid).doc(id),artworkRef(store,uid,{kind:'stamp',id}),
];

// A public link contains no trip or account identifiers. Resolve the active
// profile and both follow edges again for every listing and every open.
const album=(store:Firestore,uid:string)=>store.collection('beta2Accounts/'+uid+'/publishedCards');
const publication=(store:Firestore,uid:string,source:Source)=>album(store,uid).doc(writeKey(uid,source.kind+'-'+source.id));
const sheet=(ref:DocumentReference,n:number)=>ref.collection('pages').doc(String(n));

async function mutual(store:Firestore,reader:PageReader,owner:string,viewer?:string){
  if(!viewer)return false;
  if(viewer===owner)return true;
  const edges=await reader.getAll(store.doc('beta2Accounts/'+viewer+'/following/'+owner),
    store.doc('beta2Accounts/'+owner+'/following/'+viewer));
  return edges.every(row=>row.exists);
}
async function profileAccess(store:Firestore,reader:PageReader,name:string,viewer?:string){
  const row=(await reader.get(store.doc('beta2Profiles/'+name))).data();
  if(!row || row.groupId || row.moderationUntil>Date.now())throw missing();
  const [profile,friends]=await Promise.all([
    enabledAuthor(store,row.uid,viewer,reader),mutual(store,reader,row.uid,viewer),
  ]);
  if(profile?.handle!==name)throw missing();
  return {uid:String(row.uid),friends};
}
function allowed(scope:unknown,friends:boolean){
  return scope==='public'||(scope==='friends'&&friends);
}
async function publishedSource(store:Firestore,reader:PageReader,uid:string,friends:boolean,
    entry:DocumentData|undefined,viewer?:string){
  if(!entry||!allowed(entry.audience,friends))throw missing();
  const source=cardSource.parse(entry);
  if(source.kind==='post'){
    const row=(await reader.get(store.doc('beta2Posts/'+source.id))).data();
    const post=await readPost(store,source.id,row,viewer,reader,'reference');
    if(!post || row?.uid!==uid || post.groupId || post.sharedVisit!==entry.placeId ||
      digest([digest([source.id,uid,post.createdAt]),entry.placeId])!==entry.bound)throw missing();
  }else if(source.kind==='visit'){
    const visit=await postcardVisit(store,reader,uid,source.id);
    if(!visit || visit.placeId!==entry.placeId || digest([visit.source,entry.placeId])!==entry.bound)throw missing();
  }else{
    const stamp=(await reader.get(stamps(store,uid).doc(source.id))).data();
    if(!stamp||source.id!==entry.placeId||digest([stampKey(uid,stamp.token),source.id])!==entry.bound)throw missing();
  }
  return source;
}

// Resolve the original check-in again in the same snapshot as the artwork.
// A public post never unlocks a trip record, even at the same place.
async function current(store:Firestore,tx:Transaction,{kind,id}:Source,actor?:string,
  {reader=pageReader(tx),coverOnly=false}={}){
  let uid:string,placeId:string,source:string,canShare=false;
  let createdAt:number|undefined,day:string|undefined,postedAt:number|undefined;
  if(kind==='stamp'){
    if(!actor)throw missing();
    const [anchor]=await reader.getAll(...stampPair(store,actor,id));
    const stamp=anchor.data();
    if(!stamp)throw missing();
    uid=actor;placeId=id;source=stampKey(actor,stamp.token);createdAt=stamp.createdAt;
  }else if(kind==='visit'){
    if(!actor)throw missing();
    const visit=await postcardVisit(store,reader,actor,id);
    if(!visit)throw missing();
    uid=actor;placeId=visit.placeId;day=visit.day;source=visit.source;
  }else{
    const row=(await reader.get(store.doc('beta2Posts/'+id))).data();
    const post=await readPost(store,id,row,actor,reader,'reference');
    if(!row || !post?.sharedVisit || post.groupId)throw missing();
    uid=row.uid;postedAt=post.createdAt;placeId=post.sharedVisit;source=digest([id,uid,post.createdAt]);
    canShare=post.visibility!=='private';
  }
  const editable=uid===actor;
  const ref=artworkRef(store,uid,{kind,id});
  const saved=(await reader.get(ref)).data();
  const bound=digest([source,placeId]);
  const record=saved?.bound===bound?saved:undefined;
  const audience=record?.audience;
  const friends=audience==='friends' && await mutual(store,reader,uid,actor);
  const shared=!!(record?.shared && (audience ? allowed(audience,friends) : canShare));
  // A shelf preview never conveys a write revision. Opening the full card
  // rechecks access, source availability and the current pair of faces.
  const revision=coverOnly?'preview':editable ? record?.revision??bound : 'viewer';
  const view:PostcardView={editable,revision,placeId,shared,design:null};
  if(editable&&audience)view.audience=audience;
  if(createdAt!==undefined)view.createdAt=createdAt;
  if((editable || shared) && record?.artwork){
    view.design=cardDesign.parse(JSON.parse(record.artwork.toString('utf8')));
    if(!coverOnly && record.inside)view.inside=cardDesign.parse(JSON.parse(record.inside.toString('utf8')));
  }
  if(!coverOnly && view.design && record?.pageCount){
    const refs=Array.from({length:record.pageCount},(_,i)=>sheet(ref,i));
    view.pages=(await reader.getAll(...refs)).map(doc=>{
      const row=doc.data();
      if(!row||row.revision!==record.revision)throw conflict();
      return cardDesign.parse(JSON.parse(row.artwork.toString('utf8')));
    });
  }
  return {ref,bound,view,canShare,record,reader,uid,day,postedAt};
}

// A reported card can be opened from a post or from the author's public album.
// Reuse both access checks without copying any private layers to the report.
export async function checkCardReport(store:Firestore,tx:Transaction,viewer:string,id:string,name?:string){
  if(!name){
    const {view}=await current(store,tx,{kind:'post',id},viewer,{coverOnly:true});
    if(view.editable || !view.shared || !view.design)throw missing();
    return;
  }
  const reader=pageReader(tx);
  const {uid,friends}=await profileAccess(store,reader,name,viewer);
  if(uid===viewer)throw missing();
  const entry=(await reader.get(album(store,uid).doc(id))).data();
  const source=await publishedSource(store,reader,uid,friends,entry,viewer);
  const {view,bound}=await current(store,tx,source,uid,{reader,coverOnly:true});
  if(!view.design || !view.shared || view.audience!==entry?.audience || bound!==entry?.bound)throw missing();
}

export async function exportCards(store:Firestore,uid:string,cursor?:string):Promise<{
  items:Record<string,unknown>[]; nextCursor:string|null;
}>{
  // One book may already contain 3,900 KiB of inline image data. Read only
  // one artwork per response, including sheets at the same revision.
  return store.runTransaction(async tx=>{
    const {rows,nextCursor}=await readPage(
      store.collection('beta2Accounts/'+uid+'/postcards').select('bound'),cursor,1,tx);
    const entry=rows[0];
    if(!entry)return {items:[],nextCursor};
    const dash=entry.id.indexOf('-');
    const source=cardSource.parse({kind:entry.id.slice(0,dash),id:entry.id.slice(dash+1)});
    try{
      // Recheck the source and do not expand any linked posts, trip members
      // or stories. Only the owner's design and authored references belong here.
      const {view,record,uid:artist}=await current(store,tx,source,uid);
      if(artist!==uid || !view.editable || !view.design || !record)return {items:[],nextCursor};
      const {design,inside,pages,placeId,shared,audience}=view;
      return {items:[{id:entry.id,source,placeId,shared,audience,design,inside,pages,
        createdAt:record.createdAt,updatedAt:record.updatedAt}],nextCursor};
    }catch(error){
      if(error instanceof ApiError && error.status===404)return {items:[],nextCursor};
      throw error;
    }
  },{readOnly:true});
}

// Browsers without WebP encoding use JPEG. Strip all metadata before storage.
async function validateArtwork(design:CardDesign|null){
  if(!design)return null;
  for(const layer of design.layers){
    if(layer.kind!=='photo')continue;
    const bytes=Buffer.from(layer.image.split(',')[1],'base64');
    if(layer.image.startsWith('data:image/webp;')){
      if(!await cleanWebp(bytes))throw new ApiError(422,'media-format');
    }else{
      try{
        if(bytes[0]!==255 || bytes[1]!==216)throw Error();
        const {default:sharp}=await import('sharp');
        const image=sharp(bytes,{limitInputPixels:1600*1600,failOn:'error'});
        if((await image.metadata()).format!=='jpeg')throw Error();
        const result=await image.rotate().resize(800,800,{fit:'inside',withoutEnlargement:true}).webp({quality:76}).toBuffer();
        layer.image='data:image/webp;base64,'+result.toString('base64');
        if(layer.image.length>150000)throw Error();
      }catch{throw new ApiError(422,'media-format')}
    }
  }
  return Buffer.from(JSON.stringify(design));
}

export function registerPostcards({app,db,member,browse}:ApiScope,storiesEnabled:boolean){
  const profile=z.object({handle});
  app.openapi(createRoute({
    path:'/v1/profiles/{handle}/postcards',method:'get',middleware:[browse] as const,
    request:{params:profile,query:pageQuery},responses:responses(pageOf(albumEntry),'Check-ins visible on this profile'),
  }),async c=>{
    const store=db(),viewer=c.get('actor')?.uid,{cursor}=c.req.valid('query');
    c.header('Cache-Control','private, no-store');
    const result=await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const {uid,friends}=await profileAccess(store,reader,c.req.valid('param').handle,viewer);
      // Separate audiences in the query so private or friends-only counts
      // cannot be inferred by a guest from gaps in the page.
      const q=album(store,uid);
      const page=await readPage(friends?q:q.where('audience','==','public'),cursor,12,tx);
      const entries=await Promise.all(page.rows.map(async doc=>{
        const entry=doc.data();
        try{
          const src=await publishedSource(store,reader,uid,friends,entry,viewer);
          return albumEntry.parse({id:doc.id,placeId:entry.placeId,postId:src.kind==='post'?src.id:undefined,
            day:entry.day,createdAt:entry.createdAt});
        }catch(e){if(e instanceof ApiError&&e.status===404)return null;throw e}
      }));
      return {items:entries.filter(item=>item!==null),nextCursor:page.nextCursor};
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({
    path:'/v1/profiles/{handle}/postcards/{id}',method:'get',middleware:[browse] as const,
    request:{params:profile.extend({id:entityId}),query:z.object({side:z.literal('cover').optional()})},
    responses:responses(postcardView,'Published card with only the links this reader may open'),
  }),async c=>{
    const store=db(),viewer=c.get('actor')?.uid,{handle:name,id}=c.req.valid('param');
    c.header('Cache-Control','private, no-store');
    const result=await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const {uid,friends}=await profileAccess(store,reader,name,viewer);
      const entry=(await reader.get(album(store,uid).doc(id))).data();
      const source=await publishedSource(store,reader,uid,friends,entry,viewer);
      const {view,bound}=await current(store,tx,source,uid,{reader,coverOnly:c.req.valid('query').side==='cover'});
      if(!view.design || !view.shared || view.audience!==entry?.audience || bound!==entry?.bound)throw missing();
      return hydrateMemories(store,reader,uid,storiesEnabled,{...view,editable:false,revision:'viewer'},viewer);
    },{readOnly:true});
    return c.json(result,200);
  });
  const params=z.object({id:entityId});
  app.openapi(createRoute({
    path:'/v1/check-ins',method:'get',middleware:[member] as const,security:bearer,request:{query:pageQuery},
    responses:responses(pageOf(cardCheckIn),'My private place check-ins, newest first'),
  }),async c=>{
    const store=db(),collection=stamps(store,c.get('actor').uid),{cursor}=c.req.valid('query');
    // Keep the shelf metadata separate from the large, private designs.
    let query=collection.orderBy('createdAt','desc').limit(24);
    if(cursor){
      const anchor=await collection.doc(cursor).get();
      if(!anchor.exists)throw conflict();
      query=query.startAfter(anchor);
    }
    const page=await query.get();
    const items=page.docs.map(doc=>cardCheckIn.parse({placeId:doc.id,createdAt:doc.get('createdAt')}));
    return c.json({items,nextCursor:page.size===24?items.at(-1)!.placeId:null},200);
  });
  app.openapi(createRoute({
    path:'/v1/check-ins/{id}',method:'post',middleware:[member] as const,security:bearer,request:{params},
    responses:responses(postcardView,'Create or reopen my private check-in for this place'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid,{id}=c.req.valid('param');
    if(!await knownPlace(store,id))throw missing();
    const ref=stamps(store,uid).doc(id);
    const result=await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const [anchor]=await reader.getAll(...stampPair(store,uid,id));
      if(anchor.exists){
        const {view}=await current(store,tx,{kind:'stamp',id},uid,{reader});
        return hydrateMemories(store,reader,uid,storiesEnabled,view,uid);
      }
      const createdAt=Date.now(),token=randomUUID();
      tx.create(ref,{token,createdAt});
      // Re-checking after deletion starts a new revision chain, even on
      // the same device and date. Old edits cannot revive deleted work.
      return {editable:true,revision:digest([stampKey(uid,token),id]),placeId:id,shared:false,design:null,createdAt};
    });
    return c.json(result,200);
  });
  app.openapi(createRoute({
    path:'/v1/check-ins/{id}',method:'delete',middleware:[member] as const,security:bearer,
    request:{params,query:z.object({expected:entityId})},
    responses:responses(acknowledgement,'Remove my matching private check-in and both faces of its postcard'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid,{id}=c.req.valid('param'),{expected}=c.req.valid('query');
    await store.runTransaction(async tx=>{
      const {view,ref,record}=await current(store,tx,{kind:'stamp',id},uid);
      if(view.revision!==expected)throw conflict();
      for(let i=0;i<(record?.pageCount??0);i++)tx.delete(sheet(ref,i));
      tx.delete(publication(store,uid,{kind:'stamp',id}));
      tx.delete(ref);
      tx.delete(stamps(store,uid).doc(id));
    });
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({
    path:'/v1/postcard-memories',method:'get',middleware:[member] as const,security:bearer,
    request:{query:pageQuery.extend({kind:memoryKind})},
    responses:responses(pageOf(cardMemory),'My own available posts or moments for a private postcard'),
  }),async c=>{
    const {kind,cursor}=c.req.valid('query');
    return c.json(await memoryPage(db(),c.get('actor').uid,storiesEnabled,kind,cursor),200);
  });
  const path='/v1/postcards/{kind}/{id}';
  app.openapi(createRoute({
    path,method:'get',middleware:[browse] as const,request:{params:cardSource,query:z.object({side:z.literal('cover').optional()})},
    responses:responses(postcardView,'Artwork visible to this check-in reader. A cover preview omits the inside and write revision.'),
  }),async c=>{
    const store=db(),actor=c.get('actor')?.uid,source=c.req.valid('param');
    c.header('Cache-Control','private, no-store');
    const view=await store.runTransaction(async tx=>{
      const state=await current(store,tx,source,actor,{coverOnly:c.req.valid('query').side==='cover'});
      return hydrateMemories(store,state.reader,state.uid,storiesEnabled,state.view,actor);
    },{readOnly:true});
    return c.json(view,200);
  });
  app.openapi(createRoute({
    path,method:'post',middleware:[member] as const,security:bearer,
    request:{params:cardSource,query:z.object({book:z.literal('1').optional()}),body:jsonBody(postcardWrite)},
    responses:responses(postcardView,'Save, unshare or reset one of my check-in postcards'),
  }),async c=>{
    const uid=c.get('actor').uid,store=db(),source=c.req.valid('param'),input=c.req.valid('json');
    const fingerprint=digest(input),revision=writeKey(uid,input.operationId);
    const verify=({view,canShare,record}:Awaited<ReturnType<typeof current>>)=>{
      if(!view.editable || view.placeId!==input.placeId)throw missing();
      if(input.shared && !input.audience && !canShare)throw new ApiError(422,'role-denied');
      if(record?.revision===revision && record.fingerprint===fingerprint)return true;
      // A v1 client cannot silently discard or publish an unseen inside.
      if((view.inside && input.inside===undefined)||(record?.pageCount && input.pages===undefined)||(record?.audience && input.audience===undefined))throw conflict();
      if(view.revision!==input.expected || view.revision===revision)throw conflict();
      return false;
    };
    c.header('Cache-Control','private, no-store');
    // Check ownership before image work. No external I/O in a retried write.
    if([input.design,input.inside,...input.pages??[]].some(face=>face?.layers.some(l=>l.kind==='photo'))){
      const replay=await store.runTransaction(async tx=>{
        const prior=await current(store,tx,source,uid);
        if(verify(prior))return hydrateMemories(store,prior.reader,uid,storiesEnabled,prior.view,uid);
      },{readOnly:true});
      if(replay)return c.json(replay,200);
    }
    const artwork=await validateArtwork(input.design);
    const inside=await validateArtwork(input.inside??null);
    if((artwork?.length??0)+(inside?.length??0)>960*1024)throw new ApiError(413,'body-too-large');
    const pages:Buffer[]=[];
    for(const page of input.pages??[])pages.push((await validateArtwork(page))!);
    if(pages.reduce((n,b)=>n+b.length,(artwork?.length??0)+(inside?.length??0))>3900*1024)throw new ApiError(413,'body-too-large');
    const result=await store.runTransaction(async tx=>{
      const state=await current(store,tx,source,uid);
      if(verify(state))return hydrateMemories(store,state.reader,uid,storiesEnabled,state.view,uid);
      const view=await hydrateMemories(store,state.reader,uid,storiesEnabled,{
        ...state.view,revision,design:input.design,inside:input.inside??undefined,shared:input.shared,
        pages:input.pages?.length?input.pages:undefined,audience:input.audience,
      },uid,true);
      const index=publication(store,uid,source);
      if(input.audience && input.shared){
        tx.set(index,{...source,placeId:view.placeId,bound:state.bound,audience:input.audience,
          ...(state.day && {day:state.day}),createdAt:view.createdAt??state.postedAt??state.record?.createdAt??Date.now()});
      }else if(state.record?.audience)tx.delete(index);
      pages.forEach((artwork,i)=>tx.set(sheet(state.ref,i),{artwork,revision}));
      for(let i=pages.length;i<(state.record?.pageCount??0);i++)tx.delete(sheet(state.ref,i));
      // Replace the entire payload, so a removed photo cannot survive a reset.
      tx.set(state.ref,{bound:state.bound,revision,fingerprint,artwork,inside,shared:input.shared,pageCount:pages.length,
        ...(input.audience && {audience:input.audience}),createdAt:state.record?.createdAt??Date.now(),updatedAt:Date.now()});
      return view;
    });
    return c.json(result,200);
  });
}
