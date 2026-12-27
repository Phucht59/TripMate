import {knownPlaces} from './world.ts';
import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,Transaction,DocumentData} from 'firebase-admin/firestore';
import {bearer,pageQuery,tripSpan} from '@tripmate/api-contract';
import {recapAction,recapCard,recapRead,recapPlace,recapEdit,tripParams} from '@tripmate/api-contract/journey';
import {pageOf} from '@tripmate/api-contract/social';
import {acknowledgement,digest,writeKey} from './accounts.ts';
import {enabledAuthor,readPage} from './community.ts';
import {catalog} from './catalog.ts';
import {membership,permitted,resolveAlbumPhoto} from './group-album.ts';
import {guideBand} from './trip-sharing.ts';
import {scheduledSummary} from './trip-access.ts';
import {pageReader,type PageReader} from './page-reader.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';

const unavailable=()=>new ApiError(404,'unavailable');
const conflict=()=>new ApiError(409,'conflict');
type Edit=z.infer<typeof recapEdit>;
type Card=z.infer<typeof recapCard>;
type Point=readonly [number,number];
type Snapshot=Omit<Card,'photos'|'author'|'removed'> & {photos:Edit['photos']};
type Story={uid:string;member:string;snapshot:string;card:Snapshot};

export function directMeters(points:(Point|null)[]){
  if(points.length<2 || points.some(p=>!p))return null;
  const rad=Math.PI/180;
  let length=0;
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1]!,[c,d]=points[i]!;
    const h=Math.sin((a-c)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((b-d)*rad/2)**2;
    length+=12742000*Math.asin(Math.min(1,Math.sqrt(h)));
  }
  return Math.round(length);
}

export function measuredSegments(points:(Point|null)[]){
  let known=0,missing=0,meters=0;
  for(let i=1;i<points.length;i++){
    const distance=directMeters([points[i-1],points[i]]);
    if(distance===null)missing++;
    else{known++;meters+=distance}
  }
  return {known,missing,meters};
}

async function access(db:Firestore,read:PageReader,tripId:string,uid:string){
  const grant=await permitted(db,read,uid,tripId);
  if(!grant || process.env.TRIPMATE_RECAP==='off')throw unavailable();
  return grant;
}
async function facts(db:Firestore,tx:Transaction,read:PageReader,tripId:string,uid:string){
  const grant=await access(db,read,tripId,uid);
  const trip=grant.trip;
  const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:trip.timezone});
  const end=trip.endDate ?? (trip.startDate?scheduledSummary({...trip,id:tripId},
    (await read.get(db.doc('beta2Trips/'+tripId+'/plans/current'))).data()?.activities??[]).endDate??trip.startDate:null);
  if(trip.state!=='CLOSED' && (!end || end>=clock.format(Date.now())))throw unavailable();
  const days=trip.startDate && end ? tripSpan(trip.startDate,end):null;
  // Only the reader's actual check-ins. Never read a note or a booking to
  // build a recap, even if it was added to the same memory.
  const rows=await tx.get(db.collection('beta2Accounts/'+uid+'/memories').where('tripId','==',tripId)
    .select('placeId','visitedAt').limit(251));
  const partial=rows.size>250;
  const stops=rows.docs.slice(0,250).map(doc=>doc.data()).sort((a,b)=>a.visitedAt-b.visitedAt);
  const visited=new Set<string>();
  await knownPlaces(db,stops.map(row=>row.placeId).filter(Boolean));
  const places=stops.flatMap(row=>{
    const p=catalog.get(row.placeId);
    if(!p || visited.has(p.id))return [];
    visited.add(p.id);
    return [{...recapPlace.parse({...p,coordinates:p.coordinates??undefined}),day:clock.format(row.visitedAt)}];
  });
  const member=membership(grant);
  const points=stops.map(row=>catalog.get(row.placeId)?.coordinates??null);
  const timeline=stops.map(row=>({day:clock.format(row.visitedAt),placeId:catalog.get(row.placeId)?.id??null}));
  return {timeline,...(!partial && {segments:measuredSegments(points)}),visits:stops.length,places,partial,days,member,owner:grant.role==='OWNER',
    meters:partial?null:directMeters(points),
    snapshot:digest([member,trip.timezone,days,partial,stops])};
}

async function render(db:Firestore,read:PageReader,trip:string,viewer:string,item:Story){
  const actor=await permitted(db,read,item.uid,trip);
  if(!actor || membership(actor)!==item.member)return null;
  const author=await enabledAuthor(db,item.uid,viewer,read);
  if(!author)return null;
  const links=await Promise.all(item.card.photos.map(async ref=>{
    const photo=(await resolveAlbumPhoto(db,read,trip,viewer,ref.id))?.photo;
    // Inclusion in a recap never implies permission to reuse a visit date.
    return photo?.canRecap && photo.version===ref.version ? [{...photo,day:undefined}] : [];
  }));
  const photos=links.flat();
  return recapCard.parse({...item.card,author:author.displayName,photos,removed:photos.length!==links.length});
}

function snapshotCard(input:Edit,state:Awaited<ReturnType<typeof facts>>):Snapshot{
  const indexed=new Map(state.places.map(place=>[place.id,place]));
  const places=input.places.flatMap(id=>indexed.has(id)?[recapPlace.parse(indexed.get(id))]:[]);
  if(places.length!==input.places.length || (input.showDistance && state.meters===null) ||
    (state.partial && input.showVisits))throw conflict();
  return {...(input.title && {title:input.title}),days:state.days,places,moment:input.moment,favorite:input.favorite,photos:input.photos,
    ...(input.showVisits && {visits:state.visits}),...(input.showDistance && state.meters!==null && {meters:state.meters}),
    ...(input.confirmCost && {costRange:input.confirmCost})};
}

const draftRef=(db:Firestore,trip:string,uid:string)=>db.doc('beta2Accounts/'+uid+'/recapDrafts/'+trip);
const published=(db:Firestore,trip:string)=>db.collection('beta2Trips/'+trip+'/recaps');
function version(row:DocumentData|undefined,member:string){
  return digest([row?.version??null,member]);
}
export function registerRecap({app,member,db}:ApiScope){
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/recap',middleware:[member] as const,security:bearer,
    request:{params:tripParams},responses:responses(recapRead,'My private recap and confirmed visit statistics'),
  }),async c=>{
    const {tripId}=c.req.valid('param'),uid=c.get('actor').uid,store=db();
    const result=await store.runTransaction(async tx=>{
      const read=pageReader(tx);
      const state=await facts(store,tx,read,tripId,uid);
      const record=(await read.get(draftRef(store,tripId,uid))).data();
      const draft=record?.draft && await render(store,read,tripId,uid,record.draft);
      return recapRead.parse({...state,draft:draft??undefined,version:version(record,state.member),
        shared:!!(record?.shared && record.draft?.member===state.member),
        stale:!!draft && (draft.removed || record?.draft.snapshot!==state.snapshot)});
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(result,200);
  });

  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/recap',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(recapAction)},responses:responses(acknowledgement,'Save privately, share with contributors or withdraw'),
  }),async c=>{
    const {tripId}=c.req.valid('param'),uid=c.get('actor').uid,store=db();
    const input=c.req.valid('json');
    await store.runTransaction(async tx=>{
      const read=pageReader(tx);
      const grant=await access(store,read,tripId,uid);
      const ref=draftRef(store,tripId,uid);
      const release=published(store,tripId).doc(writeKey(uid,'recap/'+tripId));
      const receipt=store.doc('beta2Accounts/'+uid+'/receipts/recap-'+input.operationId);
      const [saved,done]=await read.getAll(ref,receipt);
      const key=digest([tripId,input]);
      if(done.exists){
        if(done.data()?.digest!==key)throw new ApiError(409,'changed-intent');
        return;
      }
      const record=saved.data();
      if(input.expected!==version(record,membership(grant)))throw conflict();
      const revision=writeKey(uid,input.operationId);
      if(input.action==='withdraw'){
        tx.delete(release);
        tx.set(ref,{version:revision,shared:false},{merge:true});
      }else{
        const state=await facts(store,tx,read,tripId,uid);
        if(input.snapshot!==state.snapshot)throw conflict();
        const story:Story=input.action==='save'?
          {uid,member:state.member,snapshot:state.snapshot,card:snapshotCard(input.edit,state)} : record?.draft;
        if(!story || story.snapshot!==state.snapshot || story.uid!==uid || story.member!==state.member)throw conflict();
        const preview=await render(store,read,tripId,uid,story);
        if(!preview || preview.removed)throw conflict();
        if(story.card.costRange){
          if(!state.owner)throw unavailable();
          const ledger=(await read.get(store.doc('beta2Trips/'+tripId+'/financial/current'))).data();
          const range=guideBand(ledger?.actual?.VND);
          if(!range || range.min!==story.card.costRange.min || range.max!==story.card.costRange.max)throw conflict();
        }
        if(input.action==='save'){
          tx.set(ref,{version:revision,draft:story,shared:!!record?.shared && record.draft?.member===state.member});
        }else{
          tx.set(release,story);
          tx.update(ref,{version:revision,shared:true});
        }
      }
      tx.create(receipt,{digest:key});
    });
    return c.json({ok:true as const},200);
  });

  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/recaps',middleware:[member] as const,security:bearer,
    request:{params:tripParams,query:pageQuery},responses:responses(pageOf(recapCard),'Current group recaps with authorized photos only'),
  }),async c=>{
    const {tripId}=c.req.valid('param'),uid=c.get('actor').uid,store=db();
    const {cursor}=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      const read=pageReader(tx);
      await access(store,read,tripId,uid);
      const page=await readPage(published(store,tripId),cursor,3,tx);
      const items=await Promise.all(page.rows.map(row=>render(store,read,tripId,uid,row.data() as Story)));
      return {items:items.flatMap(row=>row?[row]:[]),nextCursor:page.nextCursor};
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(result,200);
  });
}
