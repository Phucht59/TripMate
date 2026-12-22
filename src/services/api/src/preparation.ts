import {createRoute,z} from '@hono/zod-openapi';
import {bearer} from '@tripmate/api-contract';
import {prepBook,prepInput,prepPreview,tripParams,type PrepBook} from '@tripmate/api-contract/journey';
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
    else if(input.action==='check')items[index]={...items[index],done:input.done};
    else{
      const value=input.value;
      if(value.kind!=='booking' && (value.code||value.contact||value.zone||value.cancellation)
        || !!value.cancellation!==!!value.zone)throw new ApiError(422,'invalid-input');
      if(input.id){
        if(items[index].kind!==value.kind)throw new ApiError(409,'conflict');
        items[index]={...items[index],...value};
      }else items.push({...value,id:version,done:false});
    }
  }
  if(items.length>80)throw new ApiError(422,'preparation-limit');
  return {version,items};
}
export function registerPreparation({db,app,member}:ApiScope){
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/preparation',middleware:[member] as const,security:bearer,
    request:{params:tripParams,query:z.object({details:z.literal('yes').optional()}).strict()},
    responses:responses(z.union([prepBook,prepPreview]),'My checklist, optionally including my booking details'),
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
    return c.json(c.req.valid('query').details?result:prepPreview.parse(result),200);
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
    await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access||!tripPermissions.contribute(access.role))throw new ApiError(403,'role-denied');
      const ref=store.doc('beta2Trips/'+tripId+'/preparations/'+uid);
      const receipt=receiptRef(store,uid,operationId);
      const [previous,snapshot]=await tx.getAll(receipt,ref);
      const intent={type:'preparation',tripId,...input};
      if(checkReceipt(previous.data(),intent))return;
      if(access.trip.state!=='OPEN')throw new ApiError(403,'trip-closed');
      if(access.trip.revision!==input.baseRevision)throw new ApiError(409,'conflict');
      const next=changePreparation(current(snapshot.data()),input,writeKey(uid,operationId));
      tx.set(ref,next);
      tx.create(receipt,{operationId,tripId,digest:digest(intent),status:'confirmed'});
    });
    return c.json({ok:true as const},200);
  });
}
