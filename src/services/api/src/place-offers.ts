import {createRoute} from '@hono/zod-openapi';
import type {Firestore,DocumentData} from 'firebase-admin/firestore';
import {bearer,entityId,pageQuery} from '@tripmate/api-contract';
import {pageOf} from '@tripmate/api-contract/social';
import {invitationPrefs,placeOffer,offerContact,offerChange} from '@tripmate/api-contract/connection';
import {acknowledgement,digest,writeKey,offerEpoch} from './accounts.ts';
import {catalog} from './catalog.ts';
import {enabledAuthor,readPage} from './community.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {pageReader,type PageReader} from './page-reader.ts';
import {placeOffers} from './trip-access.ts';

const root='/v1/place-offers';
const unavailable=()=>new ApiError(404,'unavailable');
const conflict=()=>new ApiError(409,'changed-intent');
const day=86400000;
const account=(db:Firestore,uid:string)=>db.doc('beta2Accounts/'+uid);
const settings=(db:Firestore,uid:string)=>account(db,uid).collection('placeOfferPrefs').doc('current');
const inbox=(db:Firestore,uid:string)=>account(db,uid).collection('placeOffers');
const choices=(db:Firestore,uid:string,thread:string,place:string)=>account(db,uid).collection('sharedInterests').doc(writeKey(thread,place));
const prefs=(data?:DocumentData)=>invitationPrefs.parse({muted:!!data?.muted,version:data?.version??'initial'});

async function contact(db:Firestore,reader:PageReader,uid:string,id:string){
  const room=(await reader.get(db.doc('beta2Threads/'+id))).data();
  if(!room || room.tripId || room.pendingRecipient || room.declined || !Array.isArray(room.people) ||
    room.people.length!==2 || !room.people.includes(uid))return null;
  const other=room.people.find((person:string)=>person!==uid);
  if(!other)return null;
  const [a,b]=[uid,other].sort();
  if(id!==writeKey(a,b))return null;
  const person=await enabledAuthor(db,other,uid,reader);
  if(!person)return null;
  const pair=(await reader.get(offerEpoch(db,uid,other))).get('version')??'first';
  return {person,other,pair};
}

async function connection(db:Firestore,reader:PageReader,uid:string,threadId:string,placeId:string){
  const peer=await contact(db,reader,uid,threadId);
  if(!peer)return null;
  const {other,person,pair}=peer;
  const [mine,theirs,choice]=await reader.getAll(settings(db,uid),settings(db,other),
    choices(db,uid,threadId,placeId));
  const self=prefs(mine.data()),target=prefs(theirs.data());
  const optedIn=!self.muted && choice.get('pair')===pair && choice.get('version')===self.version && choice.get('enabled')===true;
  // Neither a private list nor the partner's opt-in state leaves the server.
  const paired=optedIn && !target.muted?await reader.get(choices(db,other,threadId,placeId)):null;
  const common=!!paired && paired.get('pair')===pair && paired.get('version')===target.version && paired.get('enabled')===true;
  const version=digest([placeId,threadId,person.handle,person.displayName,pair,self.version,choice.get('revision')??null]);
  return {other,self,target,pair,view:offerContact.parse({threadId,person,version,optedIn,common})};
}

async function incoming(db:Firestore,reader:PageReader,uid:string,id:string,row?:DocumentData){
  if(!row || row.state!=='pending' || row.createdAt+7*day<=Date.now() || !catalog.has(row.placeId))return null;
  const peer=await contact(db,reader,uid,row.threadId);
  if(!peer || row.sender!==peer.other || row.pair!==peer.pair)return null;
  const live=prefs((await reader.get(settings(db,uid))).data());
  if(live.muted || row.epoch!==live.version)return null;
  return placeOffer.parse({id,person:peer.person,threadId:row.threadId,createdAt:row.createdAt,placeId:row.placeId});
}

export function registerPlaceOffers({db,app,member}:ApiScope){
  app.openapi(createRoute({
    path:root+'/prefs',method:'get',security:bearer,middleware:[member] as const,
    responses:responses(invitationPrefs,'Private invitation preferences'),
  }),async c=>{
    if(!placeOffers())throw unavailable();
    c.header('Cache-Control','private, no-store');
    return c.json(prefs((await settings(db(),c.get('actor').uid).get()).data()),200);
  });
  app.openapi(createRoute({
    path:root+'/contacts',method:'get',security:bearer,middleware:[member] as const,
    request:{query:pageQuery.extend({placeId:entityId})},responses:responses(pageOf(offerContact),'Accepted direct chats, no trip grants'),
  }),async c=>{
    const {placeId,cursor}=c.req.valid('query');
    if(!placeOffers() || !catalog.has(placeId))throw unavailable();
    const uid=c.get('actor').uid,store=db();
    const result=await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const {rows,nextCursor}=await readPage(account(store,uid).collection('threads').where('box','==','main'),cursor,12,tx);
      const peers=await Promise.all(rows.map(row=>connection(store,reader,uid,row.id,placeId)));
      return {items:peers.flatMap(peer=>peer?[peer.view]:[]),nextCursor};
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(result,200);
  });
  app.openapi(createRoute({
    path:root,method:'get',security:bearer,middleware:[member] as const,
    request:{query:pageQuery},responses:responses(pageOf(placeOffer),'Pending place invitations only'),
  }),async c=>{
    if(!placeOffers())throw unavailable();
    const {cursor}=c.req.valid('query'),uid=c.get('actor').uid,store=db();
    const result=await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const {rows,nextCursor}=await readPage(inbox(store,uid).where('state','==','pending'),cursor,12,tx);
      const items=await Promise.all(rows.map(row=>incoming(store,reader,uid,row.id,row.data())));
      return {items:items.filter(row=>row!==null),nextCursor};
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(result,200);
  });
  app.openapi(createRoute({
    path:root,method:'post',security:bearer,middleware:[member] as const,
    request:{body:jsonBody(offerChange)},responses:responses(acknowledgement,'Update a private interest or handle a place invitation'),
  }),async c=>{
    if(!placeOffers())throw unavailable();
    const input=c.req.valid('json'),uid=c.get('actor').uid,store=db();
    const now=Date.now(),key=digest(input),version=writeKey(uid,input.operationId);
    await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const owner=account(store,uid);
      const receipt=owner.collection('receipts').doc('place-offer-'+input.operationId);
      const done=(await reader.get(receipt)).data();
      if(done){
        if(done.digest!==key)throw conflict();
        return;
      }
      if(input.action==='mute'){
        const ref=settings(store,uid);
        const prior=prefs((await reader.get(ref)).data());
        if(prior.version!==input.expected || prior.muted===input.muted)throw conflict();
        tx.set(ref,{muted:input.muted,version});
      }else if('placeId' in input){
        const {threadId,placeId}=input;
        if(!catalog.has(placeId))throw unavailable();
        const peer=await connection(store,reader,uid,threadId,placeId);
        if(!peer || peer.self.muted)throw unavailable();
        if(peer.view.version!==input.expected)throw conflict();
        if(input.action==='interest'){
          tx.set(choices(store,uid,threadId,placeId),{revision:version,pair:peer.pair,version:peer.self.version,enabled:input.enabled});
        }else{
          if(peer.target.muted)throw unavailable();
          const limits=owner.collection('placeOfferPrefs').doc('rate');
          const last=(await reader.get(limits)).data()?.recent??[];
          const recent=last.filter((e:{at:number})=>e.at>now-day);
          if(recent.length>=5 || recent.some((e:{thread:string})=>e.thread===threadId))throw new ApiError(429,'offer-limit');
          tx.set(limits,{recent:[...recent,{thread:threadId,at:now}]});
          const id=String(9999999999999-now)+'-'+version;
          tx.create(inbox(store,peer.other).doc(id),{threadId,placeId,state:'pending',sender:uid,pair:peer.pair,epoch:peer.target.version,createdAt:now});
        }
      }else{
        const ref=inbox(store,uid).doc(input.id);
        const row=(await reader.get(ref)).data();
        if(!row || !await incoming(store,reader,uid,input.id,row))throw unavailable();
        if(input.action==='block'){
          const peer=await contact(store,reader,uid,row.threadId);
          if(!peer)throw unavailable();
          tx.set(offerEpoch(store,uid,row.sender),{version});
          tx.set(owner.collection('blocks').doc(row.sender),{since:now,handle:peer.person.handle});
        }
        if(input.action==='report'){
          tx.create(store.doc('beta2Reports/'+version),{uid,type:'place-offer',targetId:input.id,reason:input.reason,
            digest:key,status:'requested',createdAt:now});
        }
        tx.update(ref,{state:input.action,handledAt:now});
      }
      tx.create(receipt,{digest:key});
    });
    return c.json({ok:true as const},200);
  });
}
