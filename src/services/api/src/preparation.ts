import {checkTripSize} from './trip-size.ts';
import {createRoute,z} from '@hono/zod-openapi';
import {matchesAsset,readObject,retireMedia} from './media.ts';
import {bearer,entityId} from '@tripmate/api-contract';
import {prepBook,prepInput,prepPreview,prepTimeline,tripParams,type PrepBook} from '@tripmate/api-contract/journey';
import {acknowledgement,digest,writeKey} from './accounts.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {resolveTripAccess,preparationEnabled,tripPermissions} from './trip-access.ts';
import {checkReceipt,receiptRef} from './trips.ts';

function current(raw:unknown){
  return prepBook.parse(raw??{version:'initial',items:[]});
}
const normalize=(value:string)=>value.trim().toLowerCase().normalize('NFC').replace(/\s+/gu,' ');
export function changePreparation(before:PrepBook,input:z.infer<typeof prepInput>,version:string):PrepBook{
  if(input.version!==before.version)throw new ApiError(409,'conflict');
  const items=before.items.slice();
  if(input.action==='pack'){
    const existing=new Set(items.filter(row=>row.kind==='pack').map(row=>normalize(row.title)));
    for(const title of input.titles){
      const label=normalize(title);
      if(existing.has(label))continue;
      existing.add(label);
      items.push({kind:'pack',title,id:writeKey(version,label),done:false,daysBefore:1,
        zone:null,cancellation:null,code:'',contact:'',note:''});
    }
  }else{
    const index=items.findIndex(item=>item.id===input.id);
    if(input.id && index===-1)throw new ApiError(409,'conflict');
    if(input.action==='remove')items.splice(index,1);
    else if(input.action==='confirmation'){
      const item=items[index];
      if(item.kind!=='booking'||!!item.confirmationId===!!input.mediaId)throw new ApiError(409,'conflict');
      items[index]={...item,confirmationId:input.mediaId};
    }
    else if(input.action==='check'){
      if(items[index].reservation)throw new ApiError(409,'conflict');
      items[index]={...items[index],done:input.done};
    }
    else{
      const value=input.value;
      if(value.kind!=='booking' && (value.reservation||value.code||value.contact||value.zone||value.cancellation)
        || !!value.cancellation!==!!value.zone)throw new ApiError(422,'invalid-input');
      const state=value.reservation?.state;
      const done=state?state!=='planned' && state!=='refundPending':undefined;
      if(input.id){
        if(items[index].kind!==value.kind)throw new ApiError(409,'conflict');
        items[index]={...items[index],...value,...(done!==undefined && {done})};
      }else items.push({...value,id:version,done:done??false});
    }
  }
  if(items.length>80)throw new ApiError(422,'preparation-limit');
  return {version,items};
}
function confirmationAsset(file:Record<string,unknown>|undefined,uid:string,tripId:string,bookingId?:string){
  if(!file || file.uid!==uid || file.scope!=='booking' || file.targetId!==tripId ||
    file.bookingId!==bookingId || file.retiring || file.removedAt || file.postId || file.storyId || file.memoryId ||
    typeof file.bytes!=='number' || typeof file.sha256!=='string')throw new ApiError(404,'unavailable');
  return {bytes:file.bytes,sha256:file.sha256};
}

export function registerPreparation({db,app,member}:ApiScope){
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/preparation',middleware:[member] as const,security:bearer,
    request:{params:tripParams,query:z.object({details:z.enum(['yes','timing']).optional()}).strict()},
    responses:responses(z.union([prepBook,prepPreview,prepTimeline]),'My checklist, optionally including my booking details'),
  }),async c=>{
    if(!preparationEnabled())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const store=db();
    const result=await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access||!tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
      return current((await tx.get(store.doc('beta2Trips/'+tripId+'/preparations/'+uid))).data());
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    const {details}=c.req.valid('query');
    if(details==='yes')return c.json(result,200);
    if(details==='timing'){
      const items=result.items.flatMap(({id,reservation:r})=>r && r.stopIds.length?[{
        id,stopIds:r.stopIds,state:r.state,zone:r.zone,start:r.start,end:r.end,
        ...(r.amounts && {estimate:{currency:r.amounts.currency,total:r.amounts.total}}),
      }]:[]);
      return c.json(prepTimeline.parse({version:result.version,items}),200);
    }
    const items=result.items.map(row=>{
      const r=row.reservation;
      if(!r)return row;
      if(!['planned','booked','confirmed'].includes(r.state))return {...row,cancellation:null,zone:null};
      return {...row,fixed:{zone:r.zone,start:r.start,end:r.end,due:r.amounts?.installments.map(item=>item.due)??[]}};
    });
    return c.json(prepPreview.parse({version:result.version,items}),200);
  });
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/preparation/{entryId}/confirmation',middleware:[member] as const,security:bearer,
    request:{params:tripParams.extend({entryId:entityId})},
    responses:{200:{description:'My confirmation image',content:{'image/webp':{schema:z.string().openapi({format:'binary'})}}}},
  }),async c=>{
    if(!preparationEnabled())throw new ApiError(404,'unavailable');
    const {tripId,entryId}=c.req.valid('param');
    const uid=c.get('actor').uid,store=db();
    const authorize=()=>store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
      const book=current((await tx.get(store.doc('beta2Trips/'+tripId+'/preparations/'+uid))).data());
      const id=book.items.find(row=>row.kind==='booking' && row.id===entryId)?.confirmationId;
      if(!id)throw new ApiError(404,'unavailable');
      return {id,...confirmationAsset((await tx.get(store.doc('beta2Media/'+id))).data(),uid,tripId,entryId)};
    },{readOnly:true});
    const file=await authorize();
    const bytes=await readObject(file.id);
    const latest=await authorize();
    if(file.id!==latest.id || !matchesAsset(bytes,latest))throw new ApiError(404,'unavailable');
    return c.body(bytes,200,{'content-type':'image/webp','cache-control':'private, no-store','x-content-type-options':'nosniff'});
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/preparation',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(prepInput)},responses:responses(acknowledgement,'Update my private checklist'),
  }),async c=>{
    if(!preparationEnabled())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const input=c.req.valid('json');
    const {operationId}=input;
    const store=db();
    const mediaId=input.action==='confirmation'?input.mediaId:null;
    const media=mediaId?store.doc('beta2Media/'+mediaId):null;
    const receipt=receiptRef(store,uid,operationId);
    const intent={type:'preparation',tripId,...input};
    // Read the object outside the write transaction. Recheck membership, version,
    // ownership and digest in the transaction before attaching it.
    const checked=media && await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role))throw new ApiError(403,'role-denied');
      const [prior,file]=await tx.getAll(receipt,media);
      if(checkReceipt(prior.data(),intent))return null;
      return confirmationAsset(file.data(),uid,tripId);
    },{readOnly:true});
    const bytes=checked && media?await readObject(media.id):null;
    const detached=await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access||!tripPermissions.contribute(access.role))throw new ApiError(403,'role-denied');
      const ref=store.doc('beta2Trips/'+tripId+'/preparations/'+uid);
      const [previous,snapshot]=await tx.getAll(receipt,ref);
      if(checkReceipt(previous.data(),intent))return;
      if(access.trip.state!=='OPEN')throw new ApiError(403,'trip-closed');
      if(access.trip.revision!==input.baseRevision)throw new ApiError(409,'conflict');
      const before=current(snapshot.data());
      if(input.action==='save' && input.value.reservation){
        const links=input.value.reservation.stopIds;
        if(links.length){
          const plan=await tx.get(store.doc('beta2Trips/'+tripId+'/plans/current'));
          const ids=new Set(plan.get('activities')?.map((row:{id:string})=>row.id));
          if(plan.get('revision')!==input.baseRevision || links.some(id=>!ids.has(id)))throw new ApiError(409,'conflict');
        }
      }
      const next=changePreparation(before,input,writeKey(uid,operationId));
      checkTripSize(ref.path,next,'private');
      const old=(input.action==='remove'||input.action==='confirmation')?before.items.find(row=>row.id===input.id):undefined;
      if(media && input.action==='confirmation'){
        const file=confirmationAsset((await tx.get(media)).data(),uid,tripId);
        if(!bytes || !matchesAsset(bytes,file))throw new ApiError(422,'media-format');
        tx.update(media,{bookingId:input.id});
      }else if(old?.confirmationId){
        const prior=store.doc('beta2Media/'+old.confirmationId);
        confirmationAsset((await tx.get(prior)).data(),uid,tripId,old.id);
        tx.update(prior,{bookingId:null,retiring:true,retiredAt:Date.now()});
      }
      tx.set(ref,next);
      tx.create(receipt,{operationId,tripId,digest:digest(intent),status:'confirmed'});
      return old?.confirmationId;
    });
    if(detached)await retireMedia(store,detached,uid).catch(()=>{/* retired, no longer readable */});
    return c.json({ok:true as const},200);
  });
}
