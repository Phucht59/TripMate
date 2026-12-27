import {createRoute} from '@hono/zod-openapi';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {cardSource,cardDesign,postcardView,postcardWrite,type CardDesign,type PostcardView} from '@tripmate/api-contract/journey';
import {digest,writeKey} from './accounts.ts';
import {readPost} from './community.ts';
import {postcardVisit} from './footprints.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {pageReader} from './page-reader.ts';
import {cleanWebp} from './media.ts';

const missing=()=>new ApiError(404,'unavailable');
const conflict=()=>new ApiError(409,'conflict');
type Source={kind:'visit'|'post';id:string};

// Resolve the original check-in again in the same snapshot as the artwork.
// A public post never unlocks a trip record, even at the same place.
async function current(store:Firestore,tx:Transaction,{kind,id}:Source,actor?:string){
  const reader=pageReader(tx);
  let uid:string,placeId:string,source:string,canShare=false;
  if(kind==='visit'){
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
  const ref=store.doc('beta2Accounts/'+uid+'/postcards/'+kind+'-'+id);
  const saved=(await reader.get(ref)).data();
  const bound=digest([source,placeId]);
  const record=saved?.bound===bound?saved:undefined;
  const shared=!!(canShare && record?.shared);
  const revision=editable ? record?.revision??bound : 'viewer';
  const view:PostcardView={editable,revision,placeId,shared,design:null};
  if((editable || shared) && record?.artwork){
    view.design=cardDesign.parse(JSON.parse(record.artwork.toString('utf8')));
  }
  return {ref,bound,view,canShare,record};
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

export function registerPostcards({app,db,member,browse}:ApiScope){
  const path='/v1/postcards/{kind}/{id}';
  app.openapi(createRoute({
    path,method:'get',middleware:[browse] as const,request:{params:cardSource},
    responses:responses(postcardView,'Artwork visible to this check-in reader'),
  }),async c=>{
    const store=db(),actor=c.get('actor')?.uid,source=c.req.valid('param');
    c.header('Cache-Control','private, no-store');
    const view=await store.runTransaction(async tx=>(await current(store,tx,source,actor)).view,{readOnly:true});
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
      if(view.revision!==input.expected || view.revision===revision)throw conflict();
      return false;
    };
    c.header('Cache-Control','private, no-store');
    // Check ownership before image work. No external I/O in a retried write.
    if(input.design?.layers.some(l=>l.kind==='photo')){
      const prior=await store.runTransaction(tx=>current(store,tx,source,uid),{readOnly:true});
      if(verify(prior))return c.json(prior.view,200);
    }
    const artwork=await validateArtwork(input.design);
    const result=await store.runTransaction(async tx=>{
      const state=await current(store,tx,source,uid);
      if(verify(state))return state.view;
      // Replace the entire payload, so a removed photo cannot survive a reset.
      tx.set(state.ref,{bound:state.bound,revision,fingerprint,artwork,shared:input.shared,updatedAt:Date.now()});
      return {...state.view,revision,design:input.design,shared:input.shared};
    });
    return c.json(result,200);
  });
}
