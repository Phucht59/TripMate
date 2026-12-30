import {knownPlace,knownPlaces} from './world.ts';
import {createRoute} from '@hono/zod-openapi';
import type {Firestore,DocumentData} from 'firebase-admin/firestore';
import {bearer,pageQuery} from '@tripmate/api-contract';
import {mapSettings,mapChange,footprintVisit} from '@tripmate/api-contract/journey';
import {pageOf} from '@tripmate/api-contract/social';
import {digest,writeKey,acknowledgement} from './accounts.ts';
import {catalog,discoverable} from './catalog.ts';
import {searchText} from '@tripmate/api-contract/search';
import {readPage} from './community.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {pageReader,type PageReader} from './page-reader.ts';
import {listReader} from './list-reader.ts';
import {profileMap,resolveTripAccess,tripPermissions} from './trip-access.ts';

// Current province labels for TripMate's Vietnamese destinations.
// https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/6/202qh.signed.pdf
const byDestination = new Map(Object.entries({
  'Hội An':'Đà Nẵng', 'Đà Nẵng':'Đà Nẵng', 'Đà Lạt':'Lâm Đồng', 'Mũi Né':'Lâm Đồng',
  'Hạ Long':'Quảng Ninh', 'Huế':'Huế', 'Hà Nội':'Hà Nội', 'TP. Hồ Chí Minh':'TP. Hồ Chí Minh',
  'Vũng Tàu':'TP. Hồ Chí Minh', 'Phú Quốc':'An Giang', 'Sa Pa':'Lào Cai', 'Hà Giang':'Tuyên Quang',
  'Nha Trang':'Khánh Hòa', 'Ninh Bình':'Ninh Bình', 'Quy Nhơn':'Gia Lai', 'Cần Thơ':'Cần Thơ',
}));
// Validate the public catalog projection once, not once per user or write.
const places = mapSettings.shape.places.parse([...catalog.values()].flatMap(place => {
  const province = byDestination.get(place.destination);
  return province && discoverable(place) && place.coordinates
    ? [{...place, province, country:'VN'}] : [];
}));
const known = new Set(places.map(place=>place.id));
const uniqueNames = new Map<string,string|null>();
for (const place of places) {
  for (const label of [place.name,...(catalog.get(place.id)?.aliases??[])]) {
    const key = searchText(label).trim();
    if (key) uniqueNames.set(key, uniqueNames.has(key) && uniqueNames.get(key)!==place.id ? null : place.id);
  }
}
function canonical(value:unknown) {
  if (value==='vn-ga-da-lat' && !known.has(value) && known.has('ga-da-lat')) return 'ga-da-lat';
  if (value==='ga-da-lat' && !known.has(value) && known.has('vn-ga-da-lat')) return 'vn-ga-da-lat';
  return typeof value==='string' && known.has(value) ? value : null;
}
const personalSettings = mapSettings.omit({places:true});
const missing=()=>new ApiError(404,'unavailable');
const conflict=()=>new ApiError(409,'conflict');
const profile=(db:Firestore,uid:string)=>db.doc('beta2Accounts/'+uid+'/mapSettings/current');
const mark=(db:Firestore,uid:string,id:string)=>db.doc('beta2Accounts/'+uid+'/mapVisits/'+id);
function settings(data?:DocumentData){
  const personal=personalSettings.parse({version:data?.version??'initial',hidden:data?.hidden??[],
    lists:data?.lists??{want:[],upcoming:[],return:[],favorite:[]}});
  for (const group of Object.keys(personal.lists) as Array<keyof typeof personal.lists>){
    // Preserve temporarily unavailable entries when another list is edited.
    personal.lists[group]=[...new Set(personal.lists[group].map(id=>canonical(id)??id))];
  }
  return {...personal,places};
}
function change<T>(items:T[],key:T,enabled:boolean){
  return enabled?[...new Set([...items,key])]:items.filter(item=>item!==key);
}
async function project(db:Firestore,reader:PageReader,uid:string,id:string,row?:DocumentData,
    clocks=new Map<string,Intl.DateTimeFormat>()){
  if(!row)return null;
  const access=await resolveTripAccess(db,reader,uid,row.tripId);
  if(!access || !tripPermissions.contribute(access.role))return null;
  const override=(await reader.get(mark(db,uid,id))).data();
  // A new check-in at the same stop must not inherit the old projection.
  const source=digest([row.tripId,row.stopId,row.checkInId,row.visitedAt,row.placeId]);
  const active=override?.source===source?override:undefined;
  if(active?.removed)return null;
  const zone=access.trip.timezone;
  const clock=clocks.get(zone)??new Intl.DateTimeFormat('sv-SE',{timeZone:zone});
  clocks.set(zone,clock);
  const day=active?.day??clock.format(row.visitedAt);
  const version=digest([source,access.grantVersion,access.trip.ownerEpoch,active?.version,day]);
  const key=active?.placeId??row.placeId;
  const placeId=canonical(key)??(typeof key==='string' && key.startsWith('world-')?(await knownPlace(db,key))?.id??null:null);
  // Only suggest a unique exact match. Neither the stop title nor a guessed
  // location leaves the private projection. Confirmation is a versioned edit.
  const suggestedPlaceId=!placeId && typeof row.title==='string' ? uniqueNames.get(searchText(row.title).trim()) : null;
  return {source,today:clock.format(Date.now()),visit:footprintVisit.parse({
    ...(active?.abroad===true && {abroad:true}),
    id,day,version,tripKey:writeKey(uid,row.tripId),hidden:!!active?.hidden,placeId, ...(suggestedPlaceId && {suggestedPlaceId}),
  })};
}
// Personal artwork follows the same visibility, grant and override rules as the private map.
export async function postcardVisit(db:Firestore,reader:PageReader,uid:string,id:string){
  if(!profileMap())return null;
  const [record,prefs]=await Promise.all([
    reader.get(db.doc('beta2Accounts/'+uid+'/memories/'+id)),reader.get(profile(db,uid)),
  ]);
  if(prefs.data()?.hidden?.includes('visited'))return null;
  const result=await project(db,reader,uid,id,record.data());
  if(!result?.visit.placeId || result.visit.hidden)return null;
  return {source:result.source,placeId:result.visit.placeId,day:result.visit.day};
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
      const reader=listReader(store,tx);
      const query=store.collection('beta2Accounts/'+uid+'/memories').select('tripId','placeId','visitedAt','stopId','checkInId','title');
      const page=await readPage(query,cursor,20,tx);
      await knownPlaces(store,page.rows.map(row=>row.data()?.placeId).filter(Boolean));
      const clocks=new Map<string,Intl.DateTimeFormat>();
      const records=await Promise.all(page.rows.map(row=>project(store,reader,uid,row.id,row.data(),clocks)));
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
    if('placeId' in input && !known.has(input.placeId) && !(input.placeId.startsWith('world-') && await knownPlace(store,input.placeId)))throw new ApiError(422,'place-unavailable');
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
