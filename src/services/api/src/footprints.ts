import {createRoute} from '@hono/zod-openapi';
import type {Firestore,DocumentData} from 'firebase-admin/firestore';
import {bearer,pageQuery} from '@tripmate/api-contract';
import {mapSettings,mapChange,footprintVisit} from '@tripmate/api-contract/journey';
import {pageOf} from '@tripmate/api-contract/social';
import {digest,writeKey,acknowledgement} from './accounts.ts';
import {catalog} from './catalog.ts';
import {readPage} from './community.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {pageReader,type PageReader} from './page-reader.ts';
import {profileMap,resolveTripAccess,tripPermissions} from './trip-access.ts';

// Vietnam, Resolution 202/2025/QH15. Future catalog additions require an
// explicit country & province before appearing in geographic counts.
const provinces=new Map(Object.entries({
  'hai-cafe':'Đà Nẵng','cau-dat':'Lâm Đồng',
  'ga-da-lat':'Lâm Đồng','dalat-palace':'Lâm Đồng','hoi-an-chua-cau':'Đà Nẵng','hoi-an-cho':'Đà Nẵng',
  'hoi-an':'Đà Nẵng','son-tra':'Đà Nẵng','da-lat':'Lâm Đồng','ha-long':'Quảng Ninh',
  'dai-noi':'Huế','thien-mu':'Huế','hoa-lo':'Hà Nội','dinh-doc-lap':'TP. Hồ Chí Minh','bai-sao':'An Giang',
}));
const places=[...catalog.values()].flatMap(p=>provinces.has(p.id)?[{
  ...p,coordinates:p.coordinates??undefined,province:provinces.get(p.id),country:'VN',
}]:[]);
const missing=()=>new ApiError(404,'unavailable');
const conflict=()=>new ApiError(409,'conflict');
const profile=(db:Firestore,uid:string)=>db.doc('beta2Accounts/'+uid+'/mapSettings/current');
const mark=(db:Firestore,uid:string,id:string)=>db.doc('beta2Accounts/'+uid+'/mapVisits/'+id);
function settings(data?:DocumentData){
  return mapSettings.parse({version:data?.version??'initial',hidden:data?.hidden??[],
    lists:data?.lists??{want:[],upcoming:[],return:[],favorite:[]},places});
}
function change<T>(items:T[],key:T,enabled:boolean){
  return enabled?[...new Set([...items,key])]:items.filter(item=>item!==key);
}
async function project(db:Firestore,reader:PageReader,uid:string,id:string,row?:DocumentData){
  if(!row)return null;
  const access=await resolveTripAccess(db,reader,uid,row.tripId);
  if(!access || !tripPermissions.contribute(access.role))return null;
  const override=(await reader.get(mark(db,uid,id))).data();
  // A new check-in at the same stop must not inherit the old projection.
  const source=digest([row.tripId,row.stopId,row.checkInId,row.visitedAt,row.placeId]);
  const active=override?.source===source?override:undefined;
  if(active?.removed)return null;
  const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:access.trip.timezone});
  const day=active?.day??clock.format(row.visitedAt);
  const version=digest([source,access.grantVersion,access.trip.ownerEpoch,active?.version,day]);
  const placeId=active?.placeId??row.placeId;
  return {source,today:clock.format(Date.now()),visit:footprintVisit.parse({
    ...(active?.abroad===true && {abroad:true}),
    id,day,version,tripKey:writeKey(uid,row.tripId),hidden:!!active?.hidden,placeId:provinces.has(placeId)?placeId:null,
  })};
}
export function registerFootprints({app,member,db}:ApiScope){
  app.openapi(createRoute({
    method:'get',path:'/v1/footprints',middleware:[member] as const,security:bearer,
    responses:responses(mapSettings,'My private place lists and map preferences'),
  }),async c=>{
    if(!profileMap())throw missing();
    c.header('Cache-Control','private, no-store');
    return c.json(settings((await profile(db(),c.get('actor').uid).get()).data()),200);
  });
  app.openapi(createRoute({
    method:'get',path:'/v1/footprints/visits',middleware:[member] as const,security:bearer,
    request:{query:pageQuery},responses:responses(pageOf(footprintVisit),'My permitted map entries'),
  }),async c=>{
    if(!profileMap())throw missing();
    const store=db(),uid=c.get('actor').uid,{cursor}=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const query=store.collection('beta2Accounts/'+uid+'/memories').select('tripId','placeId','visitedAt','stopId','checkInId');
      const page=await readPage(query,cursor,20,tx);
      const records=await Promise.all(page.rows.map(row=>project(store,reader,uid,row.id,row.data())));
      return {items:records.flatMap(row=>row?[row.visit]:[]),nextCursor:page.nextCursor};
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/footprints',middleware:[member] as const,security:bearer,
    request:{body:jsonBody(mapChange)},responses:responses(acknowledgement,'Edit only my map without changing a check-in or album'),
  }),async c=>{
    if(!profileMap())throw missing();
    const store=db(),uid=c.get('actor').uid,input=c.req.valid('json');
    if('placeId' in input && !provinces.has(input.placeId))throw new ApiError(422,'place-unavailable');
    await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const receipt=store.doc('beta2Accounts/'+uid+'/receipts/footprint-'+input.operationId);
      const key=digest(input),version=writeKey(uid,input.operationId);
      const done=(await reader.get(receipt)).data();
      if(done && done.digest!==key)throw conflict();
      if('id' in input){
        const record=(await reader.get(store.doc('beta2Accounts/'+uid+'/memories/'+input.id))).data();
        const current=await project(store,reader,uid,input.id,record);
        if(done)return;
        if(!current)throw missing();
        const {visit,source,today}=current;
        if(input.expected!==visit.version)throw conflict();
        if(input.action==='edit' && (input.day>today || input.day<'1900-01-01'))throw new ApiError(422,'invalid-date');
        tx.set(mark(store,uid,input.id),input.action==='remove'?{version,source,removed:true}:{
          abroad:input.action==='edit'?input.abroad??(input.placeId===visit.placeId && !!visit.abroad):!!visit.abroad,
          version,source,hidden:input.action==='hide'?input.hidden:visit.hidden,
          day:input.action==='edit'?input.day:visit.day,placeId:input.action==='edit'?input.placeId:visit.placeId,
        });
      }else{
        if(done)return;
        const ref=profile(store,uid);
        const current=settings((await reader.get(ref)).data());
        if(input.expected!==current.version)throw conflict();
        const lists=current.lists;
        if(input.action==='list')lists[input.list]=change(lists[input.list],input.placeId,input.enabled);
        const hidden=input.action==='visibility'?change(current.hidden,input.list,input.hidden):current.hidden;
        tx.set(ref,{version,hidden,lists});
      }
      tx.create(receipt,{digest:key});
    });
    return c.json({ok:true as const},200);
  });
}
