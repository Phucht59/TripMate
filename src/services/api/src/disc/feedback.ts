import {getFirebaseAdmin} from '../../lib/firebase-admin.mjs';
import {FieldPath,FieldValue} from 'firebase-admin/firestore';
import {isDeepStrictEqual} from 'node:util';
import {createRoute,type z} from '@hono/zod-openapi';
import type {Firestore,Transaction,DocumentData,DocumentReference} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {discoveryFeedback} from '@tripmate/api-contract/social';
import {acknowledgement,digest,discoveryState} from '../accounts.ts';
import {saveRef} from '../community.ts';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {pageReader,type PageReader} from '../page-reader.ts';
import {activeVisits,trackVisit,type Visit} from './funnel.ts';
import {exchanges,feedbackKey,exchangeEnabled} from './exchange.ts';
import {algorithm} from './evidence.ts';
import {readDisplay} from './tickets.ts';
import {enabled,live,isolated,itemRef} from './outbox.ts';
import {interestKey,activeInterests,cleanupAt,day,lifetime,learn,dirty,counts,updateBuckets,type Display,type Receipt,type Interest,type Pointer} from './learning.ts';
import {editionEnabled,ideaKey,requiresPersonalization} from './edition.ts';
import {resolveSource,venueTopics,invalidate} from './feed.ts';
import {delivery} from './delivery.ts';
import type {Profile} from './rank.ts';
type Event=z.infer<typeof discoveryFeedback>['events'][number];
const capacity=128;

const actorRef=(db:Firestore,uid:string)=>db.doc('discFeedback/'+feedbackKey(uid));
const settings=(db:Firestore,uid:string)=>db.doc('beta2Accounts/'+uid+'/settings/discovery');
const key=(p:Pointer)=>interestKey(p.kind,p.id);
const matches=(a:Pointer,b:Pointer)=>a.kind===b.kind && a.id===b.id;
const validRows=(raw:DocumentData|undefined,now:number):Receipt[]=>(raw?.rows??[]).filter((r:Receipt)=>r.seen>now-lifetime).map((r:Receipt)=>({...r}));
function persist(tx:Transaction,ref:DocumentReference,rows:Receipt[],now:number,prior?:number,stored?:Visit[]){
  const visits=activeVisits(stored,now);
  if(!rows.length && !visits.length){tx.delete(ref);return}
  for(const row of rows){
    if(counts(row).converted)row.convertedMinute??=Math.floor(now/60000);
    else if(!row.sent?.converted)delete row.convertedMinute;
  }
  const pending=rows.some(dirty);
  tx.set(ref,{rows,visits,expires:Math.min(...rows.map(r=>r.seen),...visits.map(v=>v.start))+lifetime,...(pending?{due:prior??now}:{})});
}
function storeLearning(tx:Transaction,ref:DocumentReference,raw:DocumentData|undefined,list:Interest[],now:number){
  if(!raw?.personalized || isDeepStrictEqual(raw.learning??[],list))return;
  if(live()){
    const uid=ref.parent.parent!.id;
    const expiry=ref.firestore.doc('discCheckpoints/interest_'+feedbackKey(uid));
    if(list.length)tx.set(expiry,{uid,due:cleanupAt(list,now)});
    else tx.delete(expiry);
  }
  tx.update(ref,list.length?{learning:list,discExpiry:cleanupAt(list,now)}:
    {learning:FieldValue.delete(),discExpiry:FieldValue.delete()});
}
async function check(db:Firestore,reader:PageReader,ptr:Pointer,uid:string,state:Profile,now:number){
  if(state.dismissed?.includes(ptr.kind+':'+ptr.id))return;
  if(ptr.kind==='place'){
    if(state.dismissed?.includes('place:'+ptr.id.split('__')[0]))return;
    const topics=venueTopics(ptr.id);
    if(!topics || state.hidden.some(t=>topics.includes(t)))return;
    return topics;
  }
  const source=await resolveSource(db,reader,ptr,uid,state,now);
  return source && source.r.owner!==uid?source.r.summary.topics as string[]:undefined;
}
async function admit(uid:string,events:Event[]){
  const limited=await delivery.admit(uid,events.map(e=>e.display));
  const issued=limited && live()?events.map(e=>readDisplay(uid,e.display)):limited;
  if(!issued)throw new ApiError(429,'slow-down');
  const grouped=new Map<string,{display:Display;actions:Set<string>}>();
  for(const [i,{display:token,action}] of events.entries()){
    const d=issued[i];
    if(!d)continue;
    const entry=grouped.get(token)??{display:d,actions:new Set<string>()};
    entry.actions.add(action);
    grouped.set(token,entry);
  }
  return grouped;
}
async function record(db:Firestore,uid:string,events:Event[],confirmed=false){
  const now=Date.now(),grouped=await admit(uid,events);
  if(!grouped.size)return;
  const ref=actorRef(db,uid),pref=settings(db,uid);
  await db.runTransaction(async tx=>{
    const reader=pageReader(tx);
    const [prior,raw]=(await reader.getAll(ref,pref)).map(doc=>doc.data());
    // A delayed packet must not recreate erased feedback. The operator deletes
    // this same document after disabling the member, so concurrent writes retry.
    if(!prior){
      const member=await reader.get(db.doc('members/'+uid));
      if(member.get('enabled')!==true || member.get('status')==='disabling')return;
    }
    if((live() && !(raw?.personalized && raw.adaptive)) || (requiresPersonalization() && !raw?.personalized))return;
    const rows=validRows(prior,now),state=discoveryState(raw);
    let history:Interest[]=state.personalized?raw?.learning??[]:[];
    const visits=activeVisits(prior?.visits,now);
    const accepted=await Promise.all([...grouped].map(async ([token,{display:d,actions}])=>{
      if(d.profileVersion!==state.version)return;
      const topics=await check(db,reader,d.entry,uid,state,now);
      if(!topics)return;
      const saved=confirmed && actions.has('bookmark')?await reader.get(saveRef(db,uid,d.entry.kind,d.entry.id)):undefined;
      return {token,d,actions,topics,saved};
    }));
    for(const event of accepted){
      if(!event)continue;
      const {token,d,actions,topics,saved}=event;
      let row=rows.find(r=>matches(r,d.entry) && r.generation===(d.entry.generation??'catalog'));
      if(!row){
        if(!actions.has('seen') || rows.length>=capacity)continue;
        row={kind:d.entry.kind,id:d.entry.id,generation:d.entry.generation??'catalog',version:d.version,
          surface:d.surface,rank:d.rank,slot:d.rank<4?'top':'rest',experiment:algorithm,delivery:digest(token).slice(0,20),
          issued:d.at,seen:now,open:0,map:false,bookmark:0,saved:false};
        rows.push(row);
      }
      if(row.version!==d.version)continue;
      if(actions.has('seen')){
        const visit=trackVisit(visits,row,now,!!d.trial);
        row.lastVisit=visit.start;
      }
      const newer=d.at>row.issued;
      if(newer && (actions.has('open') || actions.has('bookmark')))row.issued=d.at;
      const mapped=actions.has('map') && !row.map;
      const opened=actions.has('open') && (!row.open || newer);
      if(mapped)row.map=true;
      if(opened){
        row.open=now;
        if(state.personalized)row.openProfileVersion=state.version;
        else delete row.openProfileVersion;
        row.openVisit=row.lastVisit??0;
        const visit=visits.find(v=>v.start===row.openVisit);
        if(visit && row.kind==='place')visit.openedPlace=true;
      }
      if(actions.has('bookmark') && (!row.bookmark || newer))row.bookmark=now;
      const credited=!row.saved && saved?.exists && (saved.createTime?.toMillis()??0)>=d.at+1000 &&
        saved.data()?.kind===row.kind && saved.data()?.id===row.id;
      if(credited){
        row.saved=true;
        row.saveVisit=row.lastVisit??0;
        row.savedAt=saved.createTime!.toMillis();
      }
      if(state.personalized && (opened || mapped || credited))history=learn(history,key(row),topics,now,
        opened || mapped?now:undefined,credited?now:undefined);
    }
    if(!isDeepStrictEqual(prior?.rows??[],rows) || !isDeepStrictEqual(prior?.visits??[],visits))
      persist(tx,ref,rows,now,prior?.due,visits);
    storeLearning(tx,pref,raw,history,now);
  });
}
// Run only after the ordinary bookmark transaction commits. Read the actual
// document, so out-of-order callbacks, retries and undo converge on its state.
export async function reconcileBookmark(db:Firestore,uid:string,ptr:Pointer,display?:string){
  if(!enabled())return;
  const issued=live() && display?readDisplay(uid,display):undefined;
  if(display && (live()?issued && matches(issued.entry,ptr):await delivery.matches(display,uid,ptr.kind,ptr.id))){
    await record(db,uid,[{display,action:'seen'},{display,action:'bookmark'}],true);
    return;
  }
  const now=Date.now(),ref=actorRef(db,uid),pref=settings(db,uid);
  await db.runTransaction(async tx=>{
    const reader=pageReader(tx);
    const prior=(await reader.get(ref)).data();
    const rows=validRows(prior,now),related=rows.filter(r=>matches(r,ptr));
    // An unsave can outlive the seven-day attribution window. Recheck the
    // current bookmark even if only its 30-day interest remains.
    const [saved,settingsDoc]=await reader.getAll(saveRef(db,uid,ptr.kind,ptr.id),pref);
    const raw=settingsDoc.data(),state=discoveryState(raw);
    if((live() && !(state.personalized && state.adaptive)) || (requiresPersonalization() && !state.personalized))return;
    let history:Interest[]=state.personalized?raw?.learning??[]:[];
    if(!saved.exists){
      for(const r of related){r.saved=false;delete r.savedAt;delete r.saveVisit}
      if(state.personalized)history=history.map(v=>v.key===key(ptr)?{...v,kept:0}:v).filter(v=>v.kept || v.recent);
    }else{
      if(!related.length || related.some(r=>r.saved))return;
      const created=saved.createTime?.toMillis()??0;
      const row=related.sort((a,b)=>b.open-a.open)[0];
      const direct=row.open;
      if(!direct || created<direct || created>direct+day || saved.data()?.kind!==ptr.kind || saved.data()?.id!==ptr.id)return;
      const topics=await check(db,reader,row,uid,state,now);
      if(!topics)return;
      row.saved=true;row.savedAt=created;row.saveVisit=row.openVisit??0;
      // A confirmed save can remain in aggregate product metrics. Only learn
      // from a detail opening under the current opt-in, including after a reset.
      if(state.personalized && row.openProfileVersion===state.version)
        history=learn(history,key(row),topics,now,undefined,created);
    }
    if(prior && !isDeepStrictEqual(prior.rows,rows))persist(tx,ref,rows,now,prior.due,prior.visits);
    storeLearning(tx,pref,raw,history,now);
  });
}

export function registerFeedback({app,db,member}:ApiScope){
  app.openapi(createRoute({method:'post',path:'/v1/discovery/feedback',middleware:[member] as const,security:bearer,
    request:{body:jsonBody(discoveryFeedback)},responses:responses(acknowledgement,'Accept a bounded batch without revealing attribution')}),
    async c=>{
      if(!enabled())throw new ApiError(404,'unavailable');
      await record(db(),c.get('actor').uid,c.req.valid('json').events);
      return c.json({ok:true as const},200);
    });
}

// Coalesce deltas from distinct viewers. A single transaction both acknowledges
// the old counts and updates each target once. No writes to a popular card per view.
export async function compact(db:Firestore,now=Date.now()){
  if(!enabled())throw new Error('emulator only');
  const result=await db.runTransaction(async tx=>{
    const batch=await tx.get(db.collection('discFeedback').where('due','<=',now).orderBy('due').limit(12));
    const groups=new Map<string,{ref:DocumentReference;rows:Receipt[]}>();
    const checkExchange=exchangeEnabled() && batch.size>=4;
    const viewers=new Map<Receipt,string>();
    const changed=batch.docs.map(doc=>{
      const rows=validRows(doc.data(),now);
      for(const row of rows.filter(dirty)){
        const ref=row.kind==='place'?db.doc('discPlaces/'+row.id):itemRef(db,row.kind,row.id);
        if(!groups.has(ref.path) && groups.size>=48)continue;
        const group=groups.get(ref.path)??{ref,rows:[]};
        if(checkExchange && row.kind!=='place' && row.saved && !row.sent?.converted)viewers.set(row,doc.id);
        group.rows.push(row);
        groups.set(ref.path,group);
      }
      return {ref:doc.ref,rows,visits:doc.get('visits')};
    });
    const docs=groups.size?await tx.getAll(...[...groups.values()].map(g=>g.ref)):[];
    const paired=exchanges(viewers.size<12?[]:docs.flatMap(doc=>{
      const item=doc.data();
      if(!item?.owner || doc.ref.parent.id!=='discItems')return [];
      const author=feedbackKey(item.owner);
      return groups.get(doc.ref.path)!.rows.flatMap(row=>{
        const viewer=viewers.get(row);
        return viewer && row.generation===item.generation?[{viewer,author,row}]:[];
      });
    }),now);
    let flushed=0;
    for(const doc of docs){
      const current=doc.data();
      let buckets=current?.buckets;
      let updated=false,trialViews=0;
      const changes=groups.get(doc.ref.path)!.rows;
      // Settle old undos first so query order cannot cancel new evidence.
      if(paired.size)changes.sort((a,b)=>Number(paired.has(a))-Number(paired.has(b)));
      for(const row of changes){
        if(row.kind==='place' || current?.generation===row.generation){
          if(current?.trialStart && !row.sent)trialViews++;
          buckets=updateBuckets(buckets,row,now,paired.has(row));updated=true;flushed++;
        }
        row.sent=counts(row);
      }
      if(trialViews && current){
        const source=digest(['source',current.owner,current.kind,current.id]);
        for(const key of [source,current.fingerprint]){
          tx.set(db.doc('discTrials/'+key),{views:FieldValue.increment(trialViews)},{merge:true});
        }
        current.trialViews=(current.trialViews??0)+trialViews;
      }
      if(updated)tx.set(doc.ref,{...current,buckets});
    }
    for(const state of changed)persist(tx,state.ref,state.rows,now,undefined,state.visits);
    return {viewers:batch.size,targets:groups.size,flushed};
  });
  if(result.flushed)invalidate(db);
  return result;
}
const cleanupBatch=20;
const profilePath=/^beta2Accounts\/[^/]+\/settings\/discovery$/;
// Only keep a pagination position between capped runs. A restart safely
// revisits the head. Never persist an unrelated settings document in DISC.
type Boundary={at:number;path:string};
const positions=new WeakMap<Firestore,Boundary>();
export async function sweep(db:Firestore,now=Date.now(),maxBatches=32){
  if(!(isolated() || live()) || db!==getFirebaseAdmin().db)throw new Error('emulator only');
  if(!Number.isInteger(maxBatches) || maxBatches<1 || maxBatches>32 || !Number.isSafeInteger(now) || now<0)
    throw new RangeError('cleanup window');
  await delivery.sweep(now);
  let expired=0,profiles=0,skipped=0,batches=0;
  let receiptsDue=true,profilesDue=!live();
  let cursor=positions.get(db);
  // Only use a cursor with the same or a later cutoff.
  if(cursor && cursor.at>now)cursor=undefined;
  while((receiptsDue || profilesDue) && batches<maxBatches){
    const step=await db.runTransaction(async tx=>{
      let query=db.collectionGroup('settings').where('discExpiry','<=',now)
        .orderBy('discExpiry').orderBy(FieldPath.documentId()).limit(cleanupBatch);
      if(cursor)query=query.startAfter(cursor.at,db.doc(cursor.path));
      const [records,settings]=await Promise.all([
        receiptsDue?tx.get(db.collection('discFeedback').where('expires','<=',now).limit(cleanupBatch)):undefined,
        profilesDue?tx.get(query.select('discExpiry','personalized','learning')):undefined,
      ]);
      for(const doc of records?.docs??[])persist(tx,doc.ref,validRows(doc.data(),now),now,doc.get('due'),doc.get('visits'));
      let updated=0;
      for(const doc of settings?.docs??[]){
        if(!profilePath.test(doc.ref.path))continue;
        const list=doc.get('personalized')===true?activeInterests(doc.get('learning'),now):[];
        tx.update(doc.ref,list.length?{learning:list,discExpiry:cleanupAt(list,now)}:
          {learning:FieldValue.delete(),discExpiry:FieldValue.delete()});
        updated++;
      }
      const last=settings?.docs.at(-1);
      return {expired:records?.size??0,profiles:updated,skipped:(settings?.size??0)-updated,
        next:last && settings?.size===cleanupBatch?{at:Number(last.get('discExpiry')),path:last.ref.path}:undefined};
    });
    batches++;
    expired+=step.expired;profiles+=step.profiles;skipped+=step.skipped;
    receiptsDue=step.expired===cleanupBatch;
    cursor=step.next;
    profilesDue=!!cursor;
    if(cursor)positions.set(db,cursor);
    else positions.delete(db);
  }
  if(live()){
    // A small server-only expiry queue avoids a collection-group index on all account settings.
    profiles=await db.runTransaction(async tx=>{
      const due=await tx.get(db.collection('discCheckpoints').where('due','<=',now).limit(cleanupBatch));
      const refs=due.docs.filter(d=>typeof d.get('uid')==='string' && d.id==='interest_'+feedbackKey(d.get('uid')));
      const settingsDocs=refs.length?await tx.getAll(...refs.map(d=>settings(db,d.get('uid')))):[];
      settingsDocs.forEach((doc,i)=>{
        const raw=doc.data();
        const list=raw?.personalized?activeInterests(raw.learning,now):[];
        if(raw?.learning)tx.update(doc.ref,list.length?{learning:list,discExpiry:cleanupAt(list,now)}:
          {learning:FieldValue.delete(),discExpiry:FieldValue.delete()});
        if(list.length)tx.update(refs[i].ref,{due:cleanupAt(list,now)});
        else tx.delete(refs[i].ref);
      });
      return settingsDocs.length;
    });
  }
  // In the emulator profiles is cumulative across batches. Only the single
  // hosted queue pass uses a full batch as a signal to continue.
  return {expired,profiles,skipped,batches,more:receiptsDue || profilesDue || (live() && profiles>=cleanupBatch)};
}

type Action=Pointer & {note?:string;stop:string;version?:number;action:'idea'|'schedule'|'copy'};
type Changes={group:string;moved?:{stop:string;action:'schedule'|'idea'}[];added?:Action[];removed?:string[];drop?:boolean};
type Stop={id:string;placeId?:string|null;editorial?:{place:string;note?:string;choice?:string};dayIndex?:number|null;date?:string|null};
const destination=(s:Stop)=>s.editorial?['note',s.editorial.place,s.editorial.note,s.editorial.choice].join('/'):s.placeId;
const phase=(s:Stop)=>s.dayIndex!=null || s.date?'schedule' as const:'idea' as const;
export function planChanges(group:string,before:Stop[],after:Stop[],postId?:string,addedPlaceId?:string):Changes{
  const prior=new Map(before.map(s=>[s.id,s]));
  const next=new Map(after.map(s=>[s.id,s]));
  const wasPresent=new Set(before.map(destination));
  const removed=before.filter(s=>!next.has(s.id)||destination(next.get(s.id)!)!==destination(s)).map(s=>s.id);
  const added:Action[]=[],moved:NonNullable<Changes['moved']>=[];
  for(const stop of after){
    const id=stop.placeId??stop.editorial?.place;
    if(!id)continue;
    const previous=prior.get(stop.id);
    if(previous && destination(previous)===destination(stop)){
      if(phase(stop)!==phase(previous))moved.push({stop:stop.id,action:phase(stop)});
      continue;
    }
    if(wasPresent.has(destination(stop)))continue;
    const attribution=id===addedPlaceId?undefined:postId;
    added.push({stop:stop.id,...(stop.editorial?.note && !attribution?{note:stop.editorial.note}:{}),kind:attribution?'post':'place',id:attribution??id,action:phase(stop)});
  }
  return {group,added,removed,moved};
}
// Only domain handlers that have committed a new operation call this function.
// No trip, stop, account, operation or private note is copied into the counter.
export async function afterPlan(db:Firestore,uid:string,changes:Changes){
  if(!enabled() || !(changes.drop || changes.moved?.length || changes.added?.length || changes.removed?.length))return;
  const ref=actorRef(db,uid),pref=settings(db,uid),now=Date.now();
  const prefix=digest(['group',uid,changes.group]).slice(0,24)+'.';
  const identity=(stop:string)=>prefix+digest([uid,changes.group,stop]).slice(0,24);
  const removed=new Set(changes.removed?.map(identity));
  const moved=new Map(changes.moved?.map(({stop,action})=>[identity(stop),action]));
  await db.runTransaction(async tx=>{
    const reader=pageReader(tx);
    const prior=(await reader.get(ref)).data();
    if(!prior)return;
    const rows=validRows(prior,now);
    for(const row of rows)if(row.plans){
      const retained:string[]=[],origins:number[]=[],times:number[]=[];
      row.plans.forEach((plan,index)=>{
        const key=plan.slice(0,49);
        if(removed.has(key) || (changes.drop && plan.startsWith(prefix)))return;
        retained.push(moved.has(key)?key+'.'+moved.get(key):plan);
        origins.push(row.planVisits?.[index]??0);
        times.push(row.planTimes?.[index]??0);
      });
      row.plans=retained;row.planVisits=origins;
      if(row.planTimes)row.planTimes=times;
    }
    const pending=(changes.added??[]).slice(0,20);
    if(pending.length){
      const state=discoveryState((await reader.get(pref)).data());
      for(const action of requiresPersonalization() && !state.personalized?[]:pending){
        const token=identity(action.stop)+'.'+action.action;
        if(rows.some(row=>row.plans?.includes(token)))continue;
        const exact=action.note && editionEnabled()?ideaKey(action.id,action.note):null;
        const candidates=exact?rows.filter(r=>r.kind==='place' && r.id===exact):[];
        const entry=(candidates.length?candidates:rows.filter(r=>matches(r,action))).filter(r=>!!r && r.open && r.open>now-lifetime &&
          (action.version===undefined || action.version===r.version)).sort((a,b)=>b.open-a.open)[0];
        if(!entry || (entry.plans?.length??0)>=20 || !await check(db,reader,entry,uid,state,now))continue;
        if(editionEnabled())entry.planTimes=[...(entry.planTimes??(entry.plans??[]).map(()=>0)),now];
        entry.plans=[...(entry.plans??[]),token];
        entry.planVisits=[...(entry.planVisits??[]),entry.openVisit??0];
      }
    }
    if(!isDeepStrictEqual(prior.rows,rows))persist(tx,ref,rows,now,prior.due,prior.visits);
  }).catch(()=>undefined);
}
