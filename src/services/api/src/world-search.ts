import {createRoute,z} from '@hono/zod-openapi';
import {randomUUID} from 'node:crypto';
import type {Firestore} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {placeSchema,rememberWorld,type Place} from './catalog.ts';
import {knownPlace,knownPlaces,landmarkRef} from './world.ts';
import {searchCities} from './world-cities.ts';

// GeoNames supplies local search-as-you-type. The remote OpenStreetMap
// service is queried only for a signed-in user's explicit lookup.
const term=z.string().trim().min(2).max(100).regex(/^[^\p{Cc}]+$/u);
const worldId=z.string().regex(/^world-[gnwr]\d{1,16}$/);
const landmark=z.string().regex(/^world-[nwr]\d{1,16}$/);
const results=z.object({items:z.array(placeSchema)});
const query=z.object({query:term}).strict();
const searchResults=results.extend({receipt:z.uuid().optional()});
const selection=z.object({query:term.optional(),receipt:z.uuid().optional()}).strict().refine(row=>!!(row.receipt||row.query));
const missing=()=>new ApiError(404,'unavailable');
const bad=()=>new ApiError(503,'world-search-offline');
const remote=z.object({
  geometry:z.object({type:z.literal('Point'),coordinates:z.tuple([z.number().min(-180).max(180),z.number().min(-85).max(85)])}),
  properties:z.object({
    osm_type:z.enum(['N','W','R']),osm_id:z.number().int().positive().safe(),name:z.string().trim().min(1).max(120),
    countrycode:z.string().regex(/^[a-zA-Z]{2}$/).optional(),city:z.string().max(200).optional(),country:z.string().max(160).optional(),state:z.string().max(200).optional(),
    osm_key:z.string().optional(),osm_value:z.string().optional(),
  })
});
export function featurePlace(raw:unknown):Place|undefined{
  const data=remote.safeParse(raw).data;
  if(!data)return;
  const {properties:p,geometry:{coordinates:[lng,lat]}}=data;
  const id='world-'+p.osm_type.toLowerCase()+p.osm_id;
  const url='https://www.openstreetmap.org/'+({N:'node',W:'way',R:'relation'}[p.osm_type])+'/'+p.osm_id;
  const category=p.osm_key==='natural'?'Thiên nhiên':p.osm_value==='cafe'?'Cà phê':p.osm_value==='restaurant'?'Ẩm thực':
    p.osm_key==='historic'||p.osm_value==='museum'?'Văn hóa':'Địa điểm';
  const icon=({'Thiên nhiên':'ridge','Cà phê':'coffee','Ẩm thực':'meal','Văn hóa':'heritage','Địa điểm':'walk'} as const)[category];
  const name=p.name.normalize('NFC');
  return {id,name,region:'Quốc tế',countryCode:p.countrycode?.toUpperCase(),country:p.country,
    destination:(p.city||p.state||name).slice(0,80),category,photo:'/assets/pins/'+icon+'.svg',
    coordinates:[lat,lng],coordinatesSource:url,hours:null,admission:null,checkedAt:null,
    photoCredit:{title:name,url,license:'ODbL',author:'© OpenStreetMap contributors'}};
}
type SearchResults=z.infer<typeof searchResults>;
const requests=new Map<string,{until:number;read:Promise<SearchResults>}>();
// A shared, bounded ring lets a different worker resolve a selection without
// resending search terms. Only normalized public features are retained.
const receiptSlots=128,receiptLifetime=20*60_000;
async function issueReceipt(store:Firestore,items:Place[]):Promise<SearchResults>{
  if(!items.length)return {items};
  const receipt=randomUUID(),expiresAt=Date.now()+receiptLifetime;
  const cursor=store.doc('beta2WorldLimits/receipts');
  await store.runTransaction(async tx=>{
    const slot=(await tx.get(cursor)).get('next')??0;
    tx.set(cursor,{next:(slot+1)%receiptSlots});
    tx.set(store.doc('beta2WorldReceipts/'+slot),{receipt,expiresAt,items:JSON.parse(JSON.stringify(items))});
  });
  return {items,receipt};
}
async function fromReceipt(store:Firestore,receipt:string,id:string){
  const snapshot=await store.collection('beta2WorldReceipts').where('receipt','==',receipt).limit(1).get();
  const entry=snapshot.docs[0]?.data();
  if(!entry || !Number.isSafeInteger(entry.expiresAt) || entry.expiresAt<=Date.now())throw missing();
  const rows=results.safeParse(entry).data;
  return rows?.items.find(item=>item.id===id);
}
let nextSlot=0;
async function download(store:Firestore,q:string){
  const host=process.env.TRIPMATE_PHOTON_ENDPOINT||'https://photon.komoot.io/api/';
  const target=new URL(host);
  if(target.protocol!=='https:')throw bad();
  if(target.hostname==='photon.komoot.io'){
    // Keep the shared public service below one lookup per second across
    // processes. The lease contains only a timestamp, never the query.
    const limited=()=>new ApiError(429,'world-search-busy',{retryAfterSeconds:2});
    const now=Date.now();
    if(nextSlot>now)throw limited();
    nextSlot=now+1100;
    const lease=store.doc('beta2WorldLimits/photon');
    await store.runTransaction(async tx=>{
      const prior=(await tx.get(lease)).get('after');
      if(prior>Date.now())throw limited();
      tx.set(lease,{after:Date.now()+1100});
    });
  }
  target.searchParams.set('q',q);target.searchParams.set('limit','10');target.searchParams.set('lang','en');
  const response=await fetch(target,{signal:AbortSignal.timeout(5300),redirect:'error',
    headers:{accept:'application/json','user-agent':'TripMate/1.0 (https://heytripmate.me)'}});
  if(!response.ok)throw bad();
  const body=z.object({features:z.array(z.unknown()).max(32)}).parse(await response.json());
  const found=new Map<string,Place>();
  for(const feature of body.features){
    const place=featurePlace(feature);
    if(place)found.set(place.id,place);
  }
  return [...found.values()].slice(0,8);
}
async function lookup(store:Firestore,value:string){
  const name=value.normalize('NFC').replace(/\s+/gu,' ');
  const key=name.toLowerCase(),cached=requests.get(key);
  if(cached && cached.until>Date.now())return cached.read;
  const read=download(store,name).then(items=>issueReceipt(store,items)).catch(error=>{
    requests.delete(key);
    if(error instanceof ApiError)throw error;
    throw bad();
  });
  // At the public provider's maximum rate the ring wraps in 140.8 s.
  // Drop local suggestions first, so retrying an expired choice gets a fresh receipt.
  const cacheMs=process.env.TRIPMATE_PHOTON_ENDPOINT?10_000:90_000;
  requests.set(key,{until:Date.now()+cacheMs,read});
  if(requests.size>256)requests.delete(requests.keys().next().value!);
  return read;
}

export function registerWorld({app,db,member}:ApiScope){
  app.openapi(createRoute({
    path:'/v1/world/cities',method:'get',request:{query:z.object({query:term})},
    responses:responses(results,'Indexed GeoNames city and country matches'),
  }),c=>c.json({items:searchCities(c.req.valid('query').query)},200));
  app.openapi(createRoute({
    path:'/v1/world/places',method:'get',
    request:{query:z.object({ids:z.string().max(719).regex(/^world-[gnwr]\d{1,16}(?:,world-[gnwr]\d{1,16}){0,29}$/)})},
    responses:responses(results,'Public GeoNames and imported OpenStreetMap place metadata by stable ID'),
  }),async c=>{
    const ids=c.req.valid('query').ids.split(',').map(id=>worldId.parse(id));
    const found=await knownPlaces(db(),ids);
    return c.json({items:ids.flatMap(id=>found.get(id)??[])},200);
  });
  app.openapi(createRoute({
    path:'/v1/world/landmarks',method:'post',middleware:[member] as const,security:bearer,request:{body:jsonBody(query)},
    responses:responses(searchResults,'Explicit worldwide place lookup from OpenStreetMap via Photon'),
  }),async c=>c.json(await lookup(db(),c.req.valid('json').query),200));
  app.openapi(createRoute({
    path:'/v1/world/landmarks/{id}',method:'post',middleware:[member] as const,security:bearer,
    request:{params:z.object({id:landmark}),body:jsonBody(selection)},
    responses:responses(placeSchema,'Resolve a selected OpenStreetMap feature and retain only its public attribution and metadata'),
  }),async c=>{
    const store=db(),{id}=c.req.valid('param');
    const input=c.req.valid('json');
    const verified=input.receipt?await fromReceipt(store,input.receipt,id):undefined;
    if(input.receipt && !verified)throw missing();
    const present=await knownPlace(store,id);
    if(present)return c.json(present,200);
    // Old clients send only a query. Never use a query fallback for an
    // invalid, expired or overwritten receipt.
    const match=verified ?? (await lookup(store,input.query!)).items.find(item=>item.id===id);
    if(!match)throw missing();
    const ref=landmarkRef(store,id);
    const place=await store.runTransaction(async tx=>{
      const existing=await tx.get(ref);
      if(existing.exists)return placeSchema.parse(existing.data());
      tx.create(ref,JSON.parse(JSON.stringify(match)));
      return match;
    });
    rememberWorld(place);
    return c.json(place,200);
  });
}
