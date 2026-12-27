import {randomUUID} from 'node:crypto';
import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer,entityId,pageQuery} from '@tripmate/api-contract';
import {cardCheckIn,cardMemory,cardSource,cardDesign,memoryKind,postcardView,postcardWrite,
  type CardDesign,type PostcardView} from '@tripmate/api-contract/journey';
import {pageOf} from '@tripmate/api-contract/social';
import {acknowledgement,digest,writeKey} from './accounts.ts';
import {catalog} from './catalog.ts';
import {readPost} from './community.ts';
import {postcardVisit} from './footprints.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {pageReader} from './page-reader.ts';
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

// Resolve the original check-in again in the same snapshot as the artwork.
// A public post never unlocks a trip record, even at the same place.
async function current(store:Firestore,tx:Transaction,{kind,id}:Source,actor?:string,
  {reader=pageReader(tx),coverOnly=false}={}){
  let uid:string,placeId:string,source:string,canShare=false;
  let createdAt:number|undefined;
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
    uid=actor;placeId=visit.placeId;source=visit.source;
  }else{
    const row=(await reader.get(store.doc('beta2Posts/'+id))).data();
    const post=await readPost(store,id,row,actor,reader,'reference');
    if(!row || !post?.sharedVisit || post.groupId)throw missing();
    uid=row.uid;placeId=post.sharedVisit;source=digest([id,uid,post.createdAt]);
    canShare=post.visibility!=='private';
  }
  const editable=uid===actor;
  const ref=artworkRef(store,uid,{kind,id});
  const saved=(await reader.get(ref)).data();
  const bound=digest([source,placeId]);
  const record=saved?.bound===bound?saved:undefined;
  const shared=!!(canShare && record?.shared);
  // A shelf preview never conveys a write revision. Opening the full card
  // rechecks access, source availability and the current pair of faces.
  const revision=coverOnly?'preview':editable ? record?.revision??bound : 'viewer';
  const view:PostcardView={editable,revision,placeId,shared,design:null};
  if(createdAt!==undefined)view.createdAt=createdAt;
  if((editable || shared) && record?.artwork){
    view.design=cardDesign.parse(JSON.parse(record.artwork.toString('utf8')));
    if(!coverOnly && record.inside)view.inside=cardDesign.parse(JSON.parse(record.inside.toString('utf8')));
  }
  return {ref,bound,view,canShare,record,reader};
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
    if(!catalog.has(id))throw missing();
    const ref=stamps(store,uid).doc(id);
    const result=await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const [anchor]=await reader.getAll(...stampPair(store,uid,id));
      if(anchor.exists){
        const {view}=await current(store,tx,{kind:'stamp',id},uid,{reader});
        return hydrateMemories(store,reader,uid,storiesEnabled,view);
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
      const {view,ref}=await current(store,tx,{kind:'stamp',id},uid);
      if(view.revision!==expected)throw conflict();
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
      return hydrateMemories(store,state.reader,actor,storiesEnabled,state.view);
    },{readOnly:true});
    return c.json(view,200);
  });
  app.openapi(createRoute({
    path,method:'post',middleware:[member] as const,security:bearer,
    request:{params:cardSource,body:jsonBody(postcardWrite)},
    responses:responses(postcardView,'Save, unshare or reset one of my check-in postcards'),
  }),async c=>{
    const uid=c.get('actor').uid,store=db(),source=c.req.valid('param'),input=c.req.valid('json');
    const fingerprint=digest(input),revision=writeKey(uid,input.operationId);
    const verify=({view,canShare,record}:Awaited<ReturnType<typeof current>>)=>{
      if(!view.editable || view.placeId!==input.placeId)throw missing();
      if(input.shared && !canShare)throw new ApiError(422,'role-denied');
      if(record?.revision===revision && record.fingerprint===fingerprint)return true;
      // A v1 client cannot silently discard or publish an unseen inside.
      if(view.inside && input.inside===undefined)throw conflict();
      if(view.revision!==input.expected || view.revision===revision)throw conflict();
      return false;
    };
    c.header('Cache-Control','private, no-store');
    // Check ownership before image work. No external I/O in a retried write.
    if([input.design,input.inside].some(face=>face?.layers.some(l=>l.kind==='photo'))){
      const replay=await store.runTransaction(async tx=>{
        const prior=await current(store,tx,source,uid);
        if(verify(prior))return hydrateMemories(store,prior.reader,uid,storiesEnabled,prior.view);
      },{readOnly:true});
      if(replay)return c.json(replay,200);
    }
    const artwork=await validateArtwork(input.design);
    const inside=await validateArtwork(input.inside??null);
    if((artwork?.length??0)+(inside?.length??0)>960*1024)throw new ApiError(413,'body-too-large');
    const result=await store.runTransaction(async tx=>{
      const state=await current(store,tx,source,uid);
      if(verify(state))return hydrateMemories(store,state.reader,uid,storiesEnabled,state.view);
      const view=await hydrateMemories(store,state.reader,uid,storiesEnabled,{
        ...state.view,revision,design:input.design,inside:input.inside??undefined,shared:input.shared,
      },true);
      // Replace the entire payload, so a removed photo cannot survive a reset.
      tx.set(state.ref,{bound:state.bound,revision,fingerprint,artwork,inside,shared:input.shared,updatedAt:Date.now()});
      return view;
    });
    return c.json(result,200);
  });
}
