import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,DocumentData} from 'firebase-admin/firestore';
import {bearer,entityId,pageQuery} from '@tripmate/api-contract';
import {albumDecision,albumPhoto,memoryGrants,tripParams} from '@tripmate/api-contract/journey';
import {pageOf} from '@tripmate/api-contract/social';
import {digest,writeKey,acknowledgement} from './accounts.ts';
import {enabledAuthor,readPage} from './community.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {readObject,matchesAsset} from './media.ts';
import {pageReader,type PageReader} from './page-reader.ts';
import {groupAlbum,resolveTripAccess,tripPermissions} from './trip-access.ts';

type Access=NonNullable<Awaited<ReturnType<typeof resolveTripAccess>>>;
const missing=()=>new ApiError(404,'unavailable');
const location=z.object({memoryId:entityId});
const grants=(db:Firestore,trip:string)=>db.collection('beta2Trips/'+trip+'/albumGrants');
export const photoKey=(uid:string,memory:string,media:string)=>writeKey(uid,'album/'+memory+'/'+media);
export function membership(access:Access){
  return digest([access.ownerUid,access.trip.ownerEpoch??0,access.grantVersion??'owner']);
}
export async function permitted(db:Firestore,reader:PageReader,uid:string,id:string){
  if(!groupAlbum())return null;
  const role=await resolveTripAccess(db,reader,uid,id);
  return role && tripPermissions.contribute(role.role) ? role : null;
}
async function own(db:Firestore,reader:PageReader,uid:string,id:string){
  const row=(await reader.get(db.doc('beta2Accounts/'+uid+'/memories/'+id))).data();
  const access=row && await permitted(db,reader,uid,row.tripId);
  if(!row || !access)throw missing();
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:access.trip.timezone}).format(row.visitedAt);
  return {row,day,member:membership(access)};
}
function grantInfo(mediaId:string,record:DocumentData|undefined,member:string,day:string){
  const live=record?.member===member && record.shared;
  return {mediaId,version:digest([member,mediaId,day,record?.version??null]),
    audience:live?record.audience:'private',showDay:!!(live && record.day)};
}
function attached(file:DocumentData|undefined,uid:string,trip:string,memoryId:string){
  return !!file && file.scope==='trip' && file.uid===uid && file.targetId===trip && file.memoryId===memoryId &&
    !file.removedAt && !file.retiring && !file.postId && !file.storyId;
}

// Use the same live check for group listing, image reads and recap selection.
// The public shape never contains a storage key, private label, note or exact time.
export async function resolveAlbumPhoto(db:Firestore,reader:PageReader,trip:string,viewer:string,id:string,record?:DocumentData){
  const link=record??(await reader.get(grants(db,trip).doc(id))).data();
  if(!link?.shared || !['group','recap'].includes(link.audience) || !groupAlbum())return null;
  const {uid,memoryId,mediaId,version,day}=link;
  const [viewerAccess,creator,author,entry,asset]=await Promise.all([
    permitted(db,reader,viewer,trip),permitted(db,reader,uid,trip),enabledAuthor(db,uid,viewer,reader),
    reader.get(db.doc('beta2Accounts/'+uid+'/memories/'+memoryId)),reader.get(db.doc('beta2Media/'+mediaId)),
  ]);
  const row=entry.data(),file=asset.data();
  if(!viewerAccess || !creator || !author || membership(creator)!==link.member ||
    row?.tripId!==trip || !row?.mediaIds?.includes(mediaId) || !file || !attached(file,uid,trip,memoryId) ||
    file.sha256!==link.sha256 || file.bytes!==link.bytes || id!==photoKey(uid,memoryId,mediaId))return null;
  return {mediaId,bytes:file.bytes,sha256:file.sha256,photo:albumPhoto.parse({
    id,version,author:author.displayName,own:viewer===uid,day,canRecap:link.audience==='recap',
  })};
}

export function registerGroupAlbum({db,app,member}:ApiScope){
  app.openapi(createRoute({
    method:'get',path:'/v1/memories/{memoryId}/sharing',middleware:[member] as const,security:bearer,
    request:{params:location},responses:responses(memoryGrants,'Live permissions for my attached photos'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid,{memoryId}=c.req.valid('param');
    const state=await store.runTransaction(async tx=>{
      const {row,day,member}=await own(store,tx,uid,memoryId);
      const ids:string[]=row.mediaIds;
      const refs=ids.map(id=>grants(store,row.tripId).doc(photoKey(uid,memoryId,id)));
      const snap=refs.length ? await tx.getAll(...refs) : [];
      return memoryGrants.parse({day,items:ids.map((id,i)=>grantInfo(id,snap[i].data(),member,day))});
    },{readOnly:true});
    return c.json(state,200);
  });

  app.openapi(createRoute({
    method:'put',path:'/v1/memories/{memoryId}/sharing',middleware:[member] as const,security:bearer,
    request:{params:location,body:jsonBody(albumDecision)},responses:responses(acknowledgement,'Changed one photo permission'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid,{memoryId}=c.req.valid('param');
    const input=c.req.valid('json');
    const {mediaId,operationId,audience}=input;
    await store.runTransaction(async tx=>{
      const {row,day,member}=await own(store,tx,uid,memoryId);
      const ref=grants(store,row.tripId).doc(photoKey(uid,memoryId,mediaId));
      const receipt=store.doc('beta2Accounts/'+uid+'/receipts/album-'+operationId);
      const [before,photo,done]=await tx.getAll(ref,store.doc('beta2Media/'+mediaId),receipt);
      const identity=digest([memoryId,input]);
      if(done.exists){
        if(done.data()?.digest!==identity)throw new ApiError(409,'changed-intent');
        return;
      }
      const file=photo.data();
      if(!row.mediaIds.includes(mediaId) || !file || !attached(file,uid,row.tripId,memoryId))throw missing();
      if((row.revision??1)!==input.revision || grantInfo(mediaId,before.data(),member,day).version!==input.version)
        throw new ApiError(409,'conflict');
      const version=writeKey(uid,operationId);
      tx.set(ref,audience==='private'?{version,shared:false}:{
        version,shared:true,member,uid,memoryId,mediaId,audience,sha256:file.sha256,bytes:file.bytes,...(input.showDay && {day}),
      });
      tx.create(receipt,{digest:identity});
    });
    return c.json({ok:true as const},200);
  });

  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/album',middleware:[member] as const,security:bearer,
    request:{params:tripParams,query:pageQuery},responses:responses(pageOf(albumPhoto),'Group photos visible to this member'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid,{tripId}=c.req.valid('param');
    const {cursor}=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      const read=pageReader(tx);
      if(!await permitted(store,read,uid,tripId))throw missing();
      const page=await readPage(grants(store,tripId).where('shared','==',true),cursor,8,tx);
      const items=await Promise.all(page.rows.map(doc=>resolveAlbumPhoto(store,read,tripId,uid,doc.id,doc.data())));
      return {items:items.flatMap(item=>item?[item.photo]:[]),nextCursor:page.nextCursor};
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(result,200);
  });

  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/album/{photoId}/{version}',middleware:[member] as const,security:bearer,
    request:{params:tripParams.extend({photoId:entityId,version:entityId})},
    responses:{200:{description:'Authorized WebP',content:{'image/webp':{schema:z.string().openapi({format:'binary'})}}}},
  }),async c=>{
    const store=db(),uid=c.get('actor').uid,{tripId,photoId,version}=c.req.valid('param');
    const check=()=>store.runTransaction(async tx=>{
      const link=await resolveAlbumPhoto(store,pageReader(tx),tripId,uid,photoId);
      if(!link || link.photo.version!==version)throw missing();
      return link;
    },{readOnly:true});
    const initial=await check();
    const bytes=await readObject(initial.mediaId);
    if(!matchesAsset(bytes,initial))throw new ApiError(422,'media-format');
    const final=await check();
    if(initial.mediaId!==final.mediaId || initial.sha256!==final.sha256)throw missing();
    return c.body(bytes,200,{'content-type':'image/webp','cache-control':'private, no-store'});
  });
}
