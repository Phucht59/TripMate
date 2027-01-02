import {afterPlan,planChanges} from './disc/feedback.ts';
import {companionEnabled} from './companion.ts';
import {confirmedPostAction,readWithConsent} from './recommendation/feedback.ts';
import {resolveEditorial} from './place-detail.ts';
import { checkTripSize } from './trip-size.ts';
import {todayIndex, todayCandidates, directoryReaders, refreshPointers, tripPointer, indexLegacyCalendar} from './today-index.ts';
import {leftVoluntarily} from './personal-balance.ts';
import {requireSettledTrip} from './finance.ts';
import {alternativeIssue,adjustDelay,delayedDay,relatedIdeas,visitsFor,savedTimesFit} from '@tripmate/api-contract/journey';
import { entryKey } from './idea-discussion.ts';
import { randomUUID } from 'node:crypto';
import { calendarChange } from '@tripmate/api-contract/journey';
import { checkPhoto, checkPlaceOrigin, registerProposalPhoto } from './proposal-photo.ts';
import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { inProgress, routeIssue, inspectSlot, maxTripDays, tripSpan, fitsVisit, minuteOfDay, bearer, entityId, operationId, operationReceipt, pageQuery, pageSize, tripReadResult, tripStop, tripSummary } from '@tripmate/api-contract';
import { memory, mutation, privateTrip, suggestion, tripCreate, tripListEntry, tripParams } from '@tripmate/api-contract/journey';
import { created, pageOf, placeHint } from '@tripmate/api-contract/social';
import { digest, writeKey } from './accounts.ts';
import {ensurePlaces,knownPlaces,isLandmark} from './world.ts';
import { catalog, discoverable } from './catalog.ts';
import { enabledAuthor, postVisible, readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { pageReader } from './page-reader.ts';
import { listReader, optionalDoc } from './list-reader.ts';
import { teamIdeas, groupRounds, resolveTripAccess, scheduleWindow, scheduledSummary, tripCardSummary, tripPermissions, notifySchedule, activeTripGrants } from './trip-access.ts';
import { allowClockChoice, initializeTrip, validateWallTimes, offsetDate, writePlan, type PlanStop, type PriorOrder } from './trip-write.ts';
import {crossesVisitBoundary,localClockIssue,visitStarted} from '@tripmate/api-contract';

type Mutation = z.infer<typeof mutation>;
const dayKey=(s:PlanStop)=>s.date ?? String(s.dayIndex);
function personalCopyTitle(title:string){
  const suffix=' · Bản sao của tôi';
  const shortened=title.replace(/ · Bản sao của tôi(?: \d+)?$/u,'');
  const prior=/ · Bản sao của tôi(?: (\d+))?$/u.exec(title);
  const label=prior?suffix+' '+Math.min(9999,Number(prior[1]??1)+1):suffix;
  const prefix=shortened.slice(0,120-label.length).replace(/[\uD800-\uDBFF]$/u,'').trimEnd();
  return prefix+label;
}

function scheduled(stops:PlanStop[]) {
  return stops.filter(s=>s.date || s.dayIndex).sort((a,b)=>
    dayKey(a).localeCompare(dayKey(b),'vi',{numeric:true}) || (a.time||'99').localeCompare(b.time||'99'));
}

// Only the first visit after the reordered day participates in the final
// travel-time check. Its imported OSM coordinates may be absent on this worker.
export async function prepareRouteExit(store:Firestore,activities:PlanStop[],firstId:string) {
  const first=activities.find(row=>row.id===firstId);
  if(!first)return;
  const ordered=scheduled(activities);
  const index=ordered.indexOf(first);
  if(index<0)return;
  const id=ordered.find((row,i)=>i>index && dayKey(row)!==dayKey(first))?.placeId;
  if(isLandmark(id))await ensurePlaces(store,[id]);
}

// Only accept a complete permutation of one day. Times and incoming transport
// belong to slots, while identity, notes and check-ins travel with the stop.
export function reorderDay(activities:PlanStop[],ids:string[],revision:number,source:'OWNER'|'EDITOR',times?:string[],manual=false,travelMinutes?:number[],zone='Asia/Ho_Chi_Minh') {
  const ordered=scheduled(activities);
  const first=ordered.find(s=>s.id===ids[0]);
  if(!first)throw new ApiError(422,'invalid-route');
  const day=ordered.filter(s=>dayKey(s)===dayKey(first));
  const firstIndex=ordered.indexOf(day[0]);
  const byId=new Map(day.map(s=>[s.id,s]));
  if((!manual && day[0].id!==ids[0]) || ids.length!==day.length || new Set(ids).size!==day.length ||
    ids.some(id=>!byId.has(id)))throw new ApiError(422,'invalid-route');
  if(day.some((s,i)=>s.timeLocked && ids[i]!==s.id))throw new ApiError(409,'stop-time-locked');
  if(times && (times.length!==ids.length || times.some((time,i)=>{
    const start=minuteOfDay(time);
    return !fitsVisit(start,byId.get(ids[i])!.visit) ||
      (i>0 && start<minuteOfDay(times[i-1])+(byId.get(ids[i-1])!.visit?.minutes??60));
  })))throw new ApiError(422,'invalid-route');
  let changed:string|undefined;
  const next=ordered[firstIndex+day.length];
  if(travelMinutes){
    const coordinates=next?.placeId?catalog.get(next.placeId)?.coordinates:next?.coordinates;
    const onward=coordinates?.some(n=>n!==0)?next:undefined;
    if(!times || day.at(-1)?.id!==ids.at(-1) || day.some((stop,i)=>stop.priority && ids[i]!==stop.id) ||
      routeIssue(zone,ids.map((id,i)=>({...byId.get(id)!,time:times[i]})),travelMinutes,onward,ordered.slice(0,firstIndex))){
      throw new ApiError(422,'invalid-route');
    }
  }
  const replacements=ids.map((id,i)=>{
    const stop={...byId.get(id)!};
    const slot=day[i];
    const start=times?.[i]??slot.time;
    if(stop.time!==start){
      changed??=id;
      stop.previousSlot={date:stop.date,dayIndex:stop.dayIndex??null,time:stop.time,revision,source};
      stop.time=start;
    }
    if(slot.id!==id)changed??=id;
    if(i===0 && slot.id!==id){
      delete stop.arrival;
      if(slot.arrival && slot.arrival.from===ordered[firstIndex-1]?.id)stop.arrival=slot.arrival;
    }
    if(i>0){
      delete stop.arrival;
      if(slot.arrival?.from===day[i-1].id)stop.arrival={from:ids[i-1],mode:slot.arrival.mode};
    }
    return stop;
  });
  let pos=0;
  const stops=activities.map(stop=>{
    if(byId.has(stop.id))return replacements[pos++];
    if(stop===next && stop.arrival?.from===day[day.length-1].id){
      return {...stop,arrival:{...stop.arrival,from:ids[ids.length-1]}};
    }
    return stop;
  });
  return {stops,changed};
}

function restoreOrder(stops:PlanStop[],prior:PriorOrder,revision:number,source:'OWNER'|'EDITOR') {
  const byId=new Map(stops.map(s=>[s.id,s]));
  if(prior.slots.length!==stops.length || new Set(prior.slots.map(s=>s.id)).size!==byId.size)
    throw new ApiError(409,'conflict');
  return prior.slots.map(slot=>{
    const item=byId.get(slot.id);
    if(!item)throw new ApiError(409,'conflict');
    const restored={...item,time:slot.time};
    if(slot.arrival)restored.arrival=slot.arrival;
    else delete restored.arrival;
    if(slot.duration!==undefined){
      if(slot.duration)restored.visit=slot.duration;
      else delete restored.visit;
    }
    if(slot.calendar){
      restored.date=slot.calendar.date;
      restored.dayIndex=slot.calendar.dayIndex;
      if(slot.calendar.alternativeId)restored.alternativeId=slot.calendar.alternativeId;
      else delete restored.alternativeId;
    }
    if(item.time!==slot.time || item.date!==restored.date || item.dayIndex!==restored.dayIndex)restored.previousSlot={
      date:item.date,dayIndex:item.dayIndex??null,time:item.time,revision,source,
    };
    return restored;
  });
}

// Enforce this after every schedule edit, including legacy clients and bulk actions.
export function checkLocks(before:PlanStop[],after:PlanStop[],zoneChanged:boolean) {
  if(!before.some(s=>s.timeLocked))return;
  const byId=new Map(after.map(s=>[s.id,s]));
  for(const s of before){
    if(!s.timeLocked)continue;
    const next=byId.get(s.id);
    if(zoneChanged || !next?.timeLocked || s.date!==next.date || (!s.date && s.dayIndex!==next.dayIndex) ||
      s.time!==next.time || s.occurrence!==next.occurrence || (s.visit?.minutes??60)!==(next.visit?.minutes??60))
      throw new ApiError(409,'stop-time-locked');
  }
}

export function receiptRef(store: Firestore, uid: string, operationId: string) {
  return store.doc(`beta2Accounts/${uid}/operations/${operationId}`);
}

export function checkReceipt(exists: FirebaseFirestore.DocumentData | undefined, input: unknown) {
  if (!exists) return null;
  if (exists.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
  return exists;
}
async function savedCheck(store: Firestore, tx: Transaction, uid: string, ids: string[]) {
  if (!ids.length) return Promise.resolve();
  await ensurePlaces(store,ids);
  return tx.getAll(...ids.map(id => store.doc(`beta2Accounts/${uid}/saved/${id}`))).then(rows => {
    if (rows.some(row => !row.exists)) throw new ApiError(403, 'saved-place-unavailable');
  });
}

// Use only newly allocated stops of this transaction. A revisit must
// never overwrite the member's note on a previous visit to the same place.
function notesForNewVisits(stops:{id:string;placeId:string|null}[],notes:{placeId:string;text:string}[]){
  const entries=new Map<string,string>();
  for(const {placeId,text} of notes){
    const stop=stops.find(s=>s.placeId===placeId);
    if(!stop || entries.has(stop.id))throw new ApiError(422,'invalid-route');
    entries.set(stop.id,text);
  }
  return Object.fromEntries(entries);
}

async function checkRoute(store: Firestore, tx: Transaction, uid: string, places: string[], postId?: string, addedPlaceId?:string) {
  if (postId) {
    // Only copy catalog stops. Neither the post nor its author is part of the shared plan.
    const source = (await tx.get(store.doc('beta2Posts/' + postId))).data();
    if (!source || !await postVisible(store, tx, source, uid) ||
        !await enabledAuthor(store, source.uid, uid, tx) ||
        !Array.isArray(source.placeIds) || !places.every(place => place===addedPlaceId || source.placeIds.includes(place))) {
      throw new ApiError(404, 'unavailable');
    }
    if(addedPlaceId){
      const extra=catalog.get(addedPlaceId),anchor=catalog.get(source.placeIds[0]);
      if(source.visibility!=='public' || source.groupId || source.placeIds.length!==1 || !anchor || !extra ||
        !discoverable(extra) || !discoverable(anchor) || extra.id===anchor.id || extra.destination!==anchor.destination ||
        places.length!==2 || !places.includes(anchor.id) || !places.includes(extra.id))throw new ApiError(404,'unavailable');
    }
    await ensurePlaces(store,places);
  } else {
    await savedCheck(store, tx, uid, places);
  }
}

// Reuse editable itinerary activities. No reservation numbers, coordinates
// inferred from a city, or generated travel times enter the shared trip.
function travelStop(id:string, leg:import('@tripmate/api-contract/journey').Transfer, to:string, start:string|null):PlanStop{
  const origin=catalog.get(leg.from)?.destination;
  const destination=catalog.get(to)?.destination;
  if(!origin || !destination || origin===destination)throw new ApiError(422,'invalid-input');
  const label={unknown:'Di chuyển',coach:'Xe khách',flight:'Máy bay',train:'Tàu hỏa',
    car:'Ô tô',motorcycle:'Xe máy',boat:'Tàu thủy',other:'Phương tiện khác'}[leg.mode];
  const note=leg.booked?'Đã có vé':leg.mode==='unknown'?'Chưa chốt phương tiện':'Phương tiện dự kiến';
  return {id,title:(label+' · '+origin+' → '+destination).slice(0,120),placeId:null,
    date:start?offsetDate(start,leg.day-1):null,dayIndex:start?null:leg.day,time:leg.time??null,
    ...(leg.minutes && {visit:{minutes:leg.minutes}}),sharedNote:note};
}

function placeStop(id: string, placeId: string): PlanStop {
  return { id, title: catalog.get(placeId)!.name, placeId, date: null, time: null, dayIndex: null };
}

// Simultaneous ballots read and update both the proposal and the same trip
// header. Avoid lock upgrades racing inside one worker. Firestore still
// arbitrates across workers. The queue carries no actor data or results.
const ballotTurns = new WeakMap<Firestore, Map<string, Promise<void>>>();

export async function applyMutation(store: Firestore, uid: string, tripId: string, input: Mutation, visitClock:()=>number = Date.now) {
  if (input.action !== 'vote' && input.action !== 'suggest') return commitMutation(store, uid, tripId, input, visitClock);
  const turns = ballotTurns.get(store) ?? new Map<string, Promise<void>>();
  ballotTurns.set(store, turns);
  const previous = turns.get(tripId);
  let release!: () => void;
  const turn = new Promise<void>(resolve => { release = resolve; });
  turns.set(tripId, turn);
  try {
    if (previous) await previous;
    // Resolve membership, revision and replay after waiting, for this actor.
    return await commitMutation(store, uid, tripId, input, visitClock);
  } finally {
    if (turns.get(tripId) === turn) turns.delete(tripId);
    release();
  }
}

async function commitMutation(store: Firestore, uid: string, tripId: string, input: Mutation, visitClock:()=>number) {
  const postSource=input.action==='append-post'?input.postId:input.action==='save-stop'?input.placeOrigin?.postId:undefined;
  let consent:number|undefined;
  let changes:ReturnType<typeof planChanges>|undefined;
  const result=await store.runTransaction(async tx => {
    changes=undefined;
    const access = await resolveTripAccess(store, tx, uid, tripId);
    if (!access) throw new ApiError(404, 'unavailable');
    if (access.role === 'VIEWER') throw new ApiError(403, 'role-denied');
    const { role, trip } = access;
    const ref = store.doc(`beta2Trips/${tripId}`);
    const receipt = receiptRef(store, uid, input.operationId);
    const record=await readWithConsent(tx,receipt,uid,!!postSource);
    consent=record.version;
    const prior = checkReceipt(record.row, { tripId, ...input });
    if (prior) return operationReceipt.parse(prior);
    const ownerOnly = input.action === 'state';
    const contribution = input.action==='arrive' || input.action === 'skip-today' || input.action === 'reminder' || input.action === 'check-in' || input.action === 'suggest' || input.action === 'vote';
    if (ownerOnly ? !tripPermissions.manage(role) : contribution ? !tripPermissions.contribute(role) : !tripPermissions.editPlan(role)) {
      throw new ApiError(403, 'role-denied');
    }
    if (trip.revision !== input.baseRevision) throw new ApiError(409, 'conflict', { currentRevision: trip.revision });
    if (trip.state === 'CLOSED' && input.action !== 'state') throw new ApiError(403, 'trip-closed');
    const summary = tripSummary.parse({ ...trip, id: tripId });
    if ((input.action==='save-stop' || input.action==='suggest') && input.placeOrigin) {
      const place=input.action==='save-stop' ? input.fields : input;
      await checkPlaceOrigin(store,pageReader(tx),uid,input.placeOrigin,place.placeId,place.location);
    }
    if((input.action==='save-stop'||input.action==='suggest') && input.editorial){
      const origin=resolveEditorial(input.editorial);
      const fields=input.action==='save-stop'?input.fields:input;
      if(!origin || fields.location!==origin.title || fields.placeId || fields.coordinates || input.placeOrigin ||
        (input.action==='save-stop' && input.fields.title!==origin.title))throw new ApiError(422,'invalid-input');
    }
    // Proposals and votes never read or modify the private itinerary.
    if (input.action === 'vote' || input.action === 'suggest') {
      let proposalId:string|undefined;
      if (input.action === 'vote') {
        const target = ref.collection('suggestions').doc(input.suggestionId);
        const row = (await tx.get(target)).data();
        if (!row || row.status !== 'pending') throw new ApiError(404, 'unavailable');
        const votes = new Set<string>(row.votes ?? []);
        const voter = writeKey(uid, target.id);
        if (input.support) votes.add(voter);
        else votes.delete(voter);
        tx.update(target, { votes: [...votes] });
      } else {
        if (!!input.placeId === !!input.location) throw new ApiError(422, 'invalid-input');
        if (input.placeId) await ensurePlaces(store,[input.placeId]);
        const title = input.placeId ? catalog.get(input.placeId)!.name : input.location!.normalize('NFC').replace(/\s+/gu, ' ');
        if(input.photo && input.placeOrigin && (input.placeOrigin.postId!==input.photo.postId ||
          input.placeOrigin.commentId!==input.photo.commentId)) throw new ApiError(422,'invalid-input');
        if (input.photo) await checkPhoto(store,pageReader(tx),uid,input.photo,input.placeId,title);
        const key=writeKey(uid,input.operationId);
        const enhanced=teamIdeas();
        const manual=input.join || input.separate || input.coordinates;
        if(manual && (!enhanced || input.placeId || input.photo || input.placeOrigin || (input.join&&input.separate)))
          throw new ApiError(422,'invalid-input');
        const slotId = input.placeId ?? (input.separate?'manual-'+key:'custom-' + digest(title.toLowerCase()));
        const slot = ref.collection('pendingPlaces').doc(slotId);
        const locked=(await tx.get(slot)).data();
        if(!enhanced && input.note)throw new ApiError(422,'invalid-input');
        if(locked && (!enhanced || (!input.placeId && !input.join))) throw new ApiError(409, 'suggestion-pending');
        let existing=input.join??locked?.suggestionId;
        if(input.placeId && !existing){
          const legacy = ref.collection('suggestions').where('placeId', '==', input.placeId).where('status', '==', 'pending').limit(1);
          existing=(await tx.get(legacy)).docs[0]?.id;
          if(existing && !enhanced) throw new ApiError(409,'suggestion-pending');
        }
        if(locked && !existing)throw new ApiError(409,'suggestion-pending');
        const target=ref.collection('suggestions').doc(existing??key);
        if(existing){
          const row=(await tx.get(target)).data();
          if(!row || row.status!=='pending')throw new ApiError(409,'conflict');
          if(input.join){
            if(row.placeId || !relatedIdeas({title,coordinates:input.coordinates},{title:row.title,coordinates:row.coordinates}))
              throw new ApiError(409,'conflict');
          }else if(row.placeId!==input.placeId)throw new ApiError(409,'conflict');
          if(input.photo && !row.photo) tx.update(target,{photo:input.photo,photoBy:uid});
        }else {
          tx.create(slot, {pending:true,...(enhanced && {suggestionId:target.id})});
          tx.create(target, {
            ...(input.photo && {photo:input.photo,...(enhanced && {photoBy:uid})}),...(enhanced && {discussion:true}),
            ...(input.editorial && {editorial:input.editorial}),placeId:input.placeId??null,...(input.coordinates&&{coordinates:input.coordinates}),slotId,title,status:'pending',uid,votes:[],
          });
        }
        if(enhanced) {
          proposalId=target.id;
          const createdAt=Date.now();
          const source=input.placeOrigin??(input.photo && {postId:input.photo.postId,...(input.photo.commentId && {commentId:input.photo.commentId})});
          tx.create(target.collection('discussion').doc(entryKey(createdAt,key)),{
            uid,kind:'proposal',...(input.photo&&{photo:input.photo}),...(input.join&&{proposedTitle:title,...(input.coordinates&&{proposedPoint:input.coordinates})}),note:input.note??{text:''},createdAt,...(source && {source}),
          });
        }
      }
      // Wake open group discussions without changing the itinerary revision.
      // No voter, destination or ballot is included in the signal.
      tx.update(ref, { decisionVersion: writeKey(uid, input.operationId) });
      const data = operationReceipt.parse({ ...(proposalId && {proposalId}),operationId: input.operationId, status: 'confirmed', revision: summary.revision });
      tx.create(receipt, { ...data, tripId, digest: digest({ tripId, ...input }) });
      return data;
    }
    const plan = (await tx.get(ref.collection('plans').doc('current'))).data();
    if (!plan || plan.revision !== summary.revision) throw new ApiError(503, 'authority-unavailable');
    let activities = (plan.activities ?? []) as PlanStop[];
    const original=activities;
    // A title, note or clock edit in the same calendar slot never shifts the
    // final day. A move can require both a directory update and notifications.
    // Reuse only this transaction's roster and recheck recipients as usual.
    const sameDay=input.action==='save-stop' &&
      (original.find(stop=>stop.id===input.stopId)?.date??null)===input.fields.date;
    const reindex=input.action==='dates' || (!trip.endDate && !!trip.startDate &&
      !sameDay && ['save-stop','remove-stop','copy-day','append-saved','append-post','accept-suggestion','undo-order','arrange-day','delay-day'].includes(input.action));
    const roster=reindex && todayIndex() ? await activeTripGrants(store,tx,tripId) : undefined;
    const notify=(stopId:string)=>notifySchedule(store,tx,tripId,access.ownerUid,uid,stopId,roster);
    let priorOrder:PriorOrder|undefined;
    const privateRef = ref.collection('private').doc(uid);
    // A removed ID still identifies memories, visits and other members' notes.
    // A receipt replay returned above. Never attach a new write to that history.
    const retired = (id: string) => ref.collection('retiredStops').doc(writeKey(tripId, id));
    // Fetch personal data only in branches that use it. Keep the read and
    // the retired-ID check in this transaction, including on every retry.
    const loadPersonal = async () => {
      const checkRetired = trip.hasRetiredStops && input.action === 'save-stop' &&
        !activities.some(stop => stop.id === input.stopId);
      const [personal, priorStop] = checkRetired
        ? await tx.getAll(privateRef, retired(input.stopId))
        : [await tx.get(privateRef)];
      if (priorStop?.exists) throw new ApiError(409, 'stop-removed', { currentRevision: trip.revision });
      const actor = personal.data();
      const actorState = privateTrip.parse({...(actor?.arrival && {arrival:actor.arrival}), ...(actor?.skipped && {skipped:actor.skipped}), reminders: actor?.reminders ?? [], stopNotes: actor?.stopNotes ?? {}, visited: actor?.visited ?? [] });
      const savePersonal = () => {
        const updated = { ...actorState, ownerUid: uid };
        checkTripSize(privateRef.path, updated, 'private');
        tx.set(privateRef, updated);
      };
      return { actor, actorState, savePersonal };
    };
    const scopedReads = process.env.TRIPMATE_SCOPED_PLAN_READS !== 'off';
    const eager = scopedReads ? undefined : await loadPersonal();
    const checkOptimization=async (before:PlanStop[],after:PlanStop[],firstId:string,previewAt?:number)=>{
      const key=dayKey(before.find(s=>s.id===firstId)!);
      const day=scheduled(before.filter(s=>dayKey(s)===key));
      const proposed=scheduled(after.filter(s=>dayKey(s)===key));
      const byId=new Map(proposed.map((s,i)=>[s.id,{s,i}]));
      const {actorState}=eager??await loadPersonal();
      const completed=new Set(actorState.visited);
      if(actorState.arrival)completed.add(actorState.arrival.stopId);
      const now=visitClock(), zone=summary.timezone;
      for(const [i,stop] of day.entries()){
        const target=byId.get(stop.id);
        if(!target || (previewAt!==undefined && visitStarted(stop,zone,now)!==visitStarted(stop,zone,previewAt)))
          throw new ApiError(409,'conflict');
        if(target.i===i && target.s.time===stop.time)continue;
        if(completed.has(stop.id) || crossesVisitBoundary(stop,target.s,zone,now))throw new ApiError(409,'conflict');
      }
    };
    if (input.action === 'reminder') {
      const { actor, actorState } = eager ?? await loadPersonal();
      const items = actorState.reminders ?? [];
      const change = input.change;
      if (change.kind === 'add') {
        if (items.length >= 60) throw new ApiError(422, 'reminder-limit');
        items.push({id:input.operationId, text:change.text, done:false});
      } else {
        const index = items.findIndex(item=>item.id === change.id);
        if (index < 0) throw new ApiError(404, 'unavailable');
        if (change.kind === 'remove') items.splice(index,1);
        else items[index].done = change.done;
      }
      checkTripSize(privateRef.path, { ...actor, reminders:items, ownerUid:uid }, 'private');
      tx.set(privateRef, { reminders:items, ownerUid:uid }, { merge:true });
    }
    if (input.action==='set-time-lock') {
      const target=activities.find(s=>s.id===input.stopId);
      if(!target)throw new ApiError(404,'unavailable');
      if(input.locked && process.env.TRIPMATE_TIME_LOCKS==='off')throw new ApiError(409,'lock-disabled');
      if(input.locked && (!target.time || (!target.date && !target.dayIndex)))throw new ApiError(422,'activity-day-required');
      const replacement={...target};
      if(input.locked)replacement.timeLocked=true;
      else delete replacement.timeLocked;
      activities=activities.map(s=>s===target?replacement:s);
    }
    if(input.action==='alternative'){
      if(process.env.TRIPMATE_DAY_TOOLS==='off')throw new ApiError(409,'day-tools-disabled');
      if(role!=='OWNER' && role!=='EDITOR')throw new ApiError(403,'role-denied');
      const active=original.find(stop=>stop.id===input.stopId);
      if(!active)throw new ApiError(409,'conflict');
      const savedSlots=(first:string):PriorOrder=>({
        actor:writeKey(uid,tripId),first,slots:original.map(({id,time,date,dayIndex,alternativeId,arrival})=>({
          id,time,...(arrival && {arrival}),
          ...((id===input.stopId || id===input.ideaId) && {calendar:{date,dayIndex:dayIndex??null,...(alternativeId && {alternativeId})}}),
        })),
      });
      if(input.mode==='unlink'){
        if(input.ideaId!==null || !active.alternativeId)throw new ApiError(409,'conflict');
        const clean={...active};delete clean.alternativeId;
        activities=original.map(stop=>stop===active?clean:stop);
      }else{
        const idea=original.find(stop=>stop.id===input.ideaId);
        if(!idea)throw new ApiError(409,'conflict');
        const issue=alternativeIssue(original,active.id,idea.id,summary.timezone,visitClock());
        if(issue==='locked')throw new ApiError(409,'stop-time-locked');
        if(issue)throw new ApiError(422,'invalid-route');
        if(input.mode==='link'){
          activities=original.map(stop=>stop===active?{...stop,alternativeId:idea.id}:stop);
        }else{
          if(active.alternativeId!==idea.id)throw new ApiError(409,'conflict');
          const timeSlot=(stop:PlanStop)=>({date:stop.date,dayIndex:stop.dayIndex??null,time:stop.time});
          const moved=(stop:PlanStop,target:PlanStop):PlanStop=>{
            const next:PlanStop={...stop,...timeSlot(target),previousSlot:{...timeSlot(stop),revision:summary.revision+1,source:role}};
            delete next.alternativeId;delete next.arrival;
            return next;
          };
          // Swap schedule slots, never IDs. Notes, grants, check-ins and bookings stay with their original point.
          activities=original.map(stop=>{
            if(stop===active)return {...moved(idea,active),alternativeId:active.id};
            if(stop===idea)return moved(active,idea);
            if(stop.arrival?.from!==active.id && stop.arrival?.from!==idea.id)return stop;
            const next={...stop};delete next.arrival;return next;
          });
          if(process.env.TRIPMATE_ORDER_UNDO!=='off')priorOrder=savedSlots(idea.id);
          await notify(idea.id);
        }
      }
    }
    if(input.action==='delay-day'){
      if(process.env.TRIPMATE_DELAY_DAY==='off')throw new ApiError(409,'day-tools-disabled');
      if(role!=='OWNER' && role!=='EDITOR')throw new ApiError(403,'role-denied');
      const ordered=scheduled(activities);
      const anchor=ordered.find(stop=>stop.id===input.intent.first);
      if(!anchor)throw new ApiError(422,'invalid-route');
      const day=ordered.filter(stop=>dayKey(stop)===dayKey(anchor));
      const now=visitClock(),choice=input.intent.adjustment;
      const adjusted=adjustDelay(day,input.intent.first,choice,summary.timezone,now,summary.endDate);
      if(!adjusted.rows)throw new ApiError(422,'invalid-route');
      const remaining=adjusted.rows;
      const preview=delayedDay(remaining,summary.timezone,{...input.intent,first:adjusted.first},now);
      if('issue' in preview)throw new ApiError(preview.issue==='locked'?409:422,preview.issue==='locked'?'stop-time-locked':'invalid-route');
      if(input.expected.length!==remaining.length || remaining.some((stop,i)=>input.expected[i].id!==stop.id || input.expected[i].time!==preview.times[i]))
        throw new ApiError(409,'conflict',{currentRevision:trip.revision});
      if(!preview.changed.length)throw new ApiError(422,'invalid-route');
      const replacements=new Map<string,PlanStop>(remaining.map((stop,i)=>[stop.id,{...stop,time:preview.times[i]}]));
      if(adjusted.removed)replacements.set(adjusted.removed.id,adjusted.removed);
      activities=activities.map(stop=>{
        const next=replacements.get(stop.id);
        if(!next)return stop;
        if(next.time!==stop.time || next.date!==stop.date || next.dayIndex!==stop.dayIndex)
          next.previousSlot={date:stop.date,dayIndex:stop.dayIndex??null,time:stop.time,revision:summary.revision+1,source:role};
        return next;
      });
      if(choice && choice.kind!=='shorten'){
        const order=scheduled(activities);
        const from=new Map(order.map((stop,i)=>[stop.id,order[i-1]?.id]));
        activities=activities.map(stop=>{
          if(!stop.arrival || stop.arrival.from===from.get(stop.id))return stop;
          const next={...stop};delete next.arrival;return next;
        });
      }
      if(process.env.TRIPMATE_ORDER_UNDO!=='off')priorOrder={
        actor:writeKey(uid,tripId),first:anchor.id,
        slots:original.map(({id,time,arrival,visit,date,dayIndex,alternativeId})=>({id,time,...(arrival && {arrival}),
          ...(choice?.id===id && {duration:visit??null,calendar:{date,dayIndex:dayIndex??null,...(alternativeId && {alternativeId})}}),
        })),
      };
      await notify(anchor.id);
    }
    if (input.action==='undo-order') {
      if(role!=='OWNER' && role!=='EDITOR')throw new ApiError(403,'role-denied');
      const prior=plan.priorOrder as PriorOrder|undefined;
      if(!prior || prior.actor!==writeKey(uid,tripId))throw new ApiError(409,'conflict');
      const restored=restoreOrder(activities,prior,summary.revision+1,role);
      if(prior.optimized)await checkOptimization(activities,restored,prior.first);
      activities=restored;
      await notify(prior.first);
    }
    if ((input.action==='copy-day' || input.action==='arrange-day') && process.env.TRIPMATE_DAY_TOOLS==='off')
      throw new ApiError(409,'day-tools-disabled');
    if (input.action==='copy-day') {
      const ordered=scheduled(activities);
      const first=ordered.find(s=>s.id===input.first);
      if(!first)throw new ApiError(422,'invalid-route');
      const source=ordered.filter(s=>dayKey(s)===dayKey(first));
      const date=summary.startDate?offsetDate(summary.startDate,input.targetDay-1):null;
      if(source[0]!==first || (date?date===first.date:input.targetDay===first.dayIndex))
        throw new ApiError(422,'invalid-route');
      if(summary.startDate && (!date || !tripStop.shape.date.safeParse(date).success || (summary.endDate && date>summary.endDate)))throw new ApiError(422,'activity-outside-trip');
      if(activities.length+source.length>250)throw new ApiError(422,'trip-activity-limit');
      // Only copy planning fields. Remap intraday legs and do not assume bookings, hours or attendance.
      const ids=source.map(()=>randomUUID());
      const copies=source.map(({title,time,placeId,location,coordinates,visit,arrival},i):PlanStop=>({
        id:ids[i],title,time,placeId,date,dayIndex:date?null:input.targetDay,
        ...(location && {location}),...(coordinates && {coordinates}),
        ...(visit && {visit:{minutes:visit.minutes}}),
        ...(i>0 && arrival?.from===source[i-1].id && {arrival:{mode:arrival.mode,from:ids[i-1]}}),
      }));
      activities=[...activities,...copies];
      await notify(copies[0].id);
    }
    if (input.action === 'reorder-day' || input.action==='arrange-day') {
      if(role!=='OWNER' && role!=='EDITOR')throw new ApiError(403,'role-denied');
      if(input.action==='reorder-day' && input.travelMinutes)await prepareRouteExit(store,activities,input.stopIds[0]);
      const {stops,changed}=reorderDay(activities,input.stopIds,summary.revision+1,role,
        input.action==='reorder-day'?input.times:undefined,input.action==='arrange-day',
        input.action==='reorder-day'?input.travelMinutes:undefined,summary.timezone);
      if(input.action==='reorder-day'){
        validateWallTimes(summary.timezone,stops,activities);
        await checkOptimization(activities,stops,input.stopIds[0],input.previewAt);
        if(!input.travelMinutes && activities.find(stop=>stop.id===input.stopIds[0])?.date)
          throw new ApiError(422,'invalid-route');
      }
      // One notification for the batch. Each affected stop retains its prior time.
      if(changed)await notify(changed);
      if(process.env.TRIPMATE_ORDER_UNDO!=='off')priorOrder={
        actor:writeKey(uid,tripId),first:input.stopIds[0],...(input.action==='reorder-day' && {optimized:true as const}),
        slots:activities.map(({id,time,arrival})=>({id,time,...(arrival && {arrival})})),
      };
      activities=stops;
    }
    if (input.action === 'set-transport') {
      const ordered=scheduled(activities);
      const index=ordered.findIndex(s=>s.id===input.stopId);
      if(index<1 || ordered[index-1].id!==input.arrival.from)throw new ApiError(422,'invalid-input');
      activities=activities.map(s=>s.id===input.stopId?{...s,arrival:input.arrival}:s);
    }
    if (input.action === 'save-stop') {
      const { actor, actorState, savePersonal } = eager ?? await loadPersonal();
      if(input.fields.coordinates && (input.fields.placeId || !input.fields.location))throw new ApiError(422,'invalid-input');
      if (input.fields.placeId) await ensurePlaces(store,[input.fields.placeId]);
      if (input.fields.time && !input.fields.date && input.fields.dayIndex == null) throw new ApiError(422, 'activity-day-required');
      // A client can rebase its revision without updating the draft calendar.
      // An unscheduled idea remains valid in either mode.
      const { date, dayIndex } = input.fields;
      if (date ? !summary.startDate || date < summary.startDate || (summary.endDate && date > summary.endDate)
        : summary.startDate && dayIndex != null) throw new ApiError(422, 'activity-outside-trip');
      const previous = activities.find(item=>item.id===input.stopId);
      if(!previous || previous.placeId!==input.fields.placeId || input.editorial){
        const first=visitsFor(activities,input.fields.placeId,input.stopId,input.editorial)[0];
        if(first?.id!==input.repeatOf)throw new ApiError(409,'conflict',{currentRevision:trip.revision});
      }
      if (date && date !== previous?.date && tripSpan(summary.startDate, date) >
          Math.max(maxTripDays, tripSpan(summary.startDate, summary.endDate))) throw new ApiError(422, 'activity-outside-trip');
      // Legacy clients omit priority when editing unrelated fields. Keep it
      // until a planner explicitly clears it. A priority is not a time lock.
      const {priority, ...fields} = input.fields;
      if(priority && !previous?.priority && process.env.TRIPMATE_STOP_PRIORITY==='off')
        throw new ApiError(422,'priority-disabled');
      const stop:PlanStop = { ...fields, id: input.stopId, ...((priority ?? previous?.priority) && {priority:true}) };
      if(fields.occurrence!==undefined){
        if(!allowClockChoice() || localClockIssue(summary.timezone,date,fields.time)!=='repeated')
          throw new ApiError(422,'clock-choice');
      }else if(previous?.occurrence!==undefined && previous.date===date && previous.time===fields.time){
        // An older client editing a title must not reset the confirmed occurrence.
        stop.occurrence=previous.occurrence;
      }
      if(input.editorial)stop.editorial=input.editorial;
      else if(previous?.editorial && previous.title===stop.title)stop.editorial=previous.editorial;
      if(previous?.timeLocked)stop.timeLocked=true;
      if(previous?.alternativeId)stop.alternativeId=previous.alternativeId;
      if(previous?.arrival)stop.arrival=previous.arrival;
      if (previous?.photoSuggestionId && previous.placeId===stop.placeId &&
          (stop.placeId || previous.location===stop.location)) stop.photoSuggestionId=previous.photoSuggestionId;
      if (previous && (role==='EDITOR' || role==='OWNER')) {
        const moved = previous.time!==stop.time || previous.date!==date || previous.occurrence!==stop.occurrence ||
          (!date && (previous.dayIndex ?? null)!==(dayIndex ?? null));
        if (moved) {
          await notify(stop.id);
          stop.previousSlot = {
            date:previous.date,dayIndex:previous.dayIndex ?? null,time:previous.time,
            ...(previous.occurrence!==undefined && {occurrence:previous.occurrence}),
            revision:summary.revision+1,source:role,
          };
        }
        else if (previous.previousSlot) stop.previousSlot=previous.previousSlot;
      }
      activities = previous ? activities.map(item=>item.id===stop.id?stop:item) : [...activities,stop];
      // Keep the initial private record for account export. On later edits,
      // compare inside this transaction so a retry sees concurrent changes.
      const skipUnchanged = process.env.TRIPMATE_SKIP_UNCHANGED_NOTES !== 'off';
      const sameNote = input.privateNote
        ? actorState.stopNotes[stop.id] === input.privateNote
        : !Object.hasOwn(actorState.stopNotes, stop.id);
      if (!skipUnchanged || actor?.ownerUid !== uid || !sameNote) {
        if (input.privateNote) actorState.stopNotes[stop.id] = input.privateNote;
        else delete actorState.stopNotes[stop.id];
        savePersonal();
      }
    }
    if (input.action === 'remove-stop') {
      if (!activities.some(stop => stop.id === input.stopId)) throw new ApiError(409, 'stop-removed', { currentRevision: trip.revision });
      // The successor's transport belongs to the retired leg. Do not carry
      // its mode onto a different route or expose the removed ID to viewers.
      activities = activities.filter(stop => stop.id !== input.stopId).map(stop => {
        if (stop.arrival?.from !== input.stopId) return stop;
        const next = { ...stop };
        delete next.arrival;
        return next;
      });
      tx.set(retired(input.stopId), { removed: true });
    }
    if (input.action === 'append-saved' || input.action === 'append-post') {
      const { placeIds, days, times } = input;
      if(times){
        if(!companionEnabled() || !summary.startDate || !days || times.length!==placeIds.length ||
          times.some((slot,i)=>slot && !days[i]))throw new ApiError(422,'invalid-route');
        for(const day of new Set(days)){
          if(!day)continue;
          const group=times.filter((_,i)=>days[i]===day);
          const slots=group.filter(slot=>slot!==null);
          if(!slots.length)continue;
          const date=offsetDate(summary.startDate,day-1);
          if(!date || slots.length!==group.length || !savedTimesFit(slots,date,summary.timezone) ||
            slots.some(slot=>inspectSlot(activities,{date,time:slot.time,visit:{minutes:slot.minutes}},summary.timezone).overlaps.length)){
            throw new ApiError(422,'invalid-route');
          }
        }
      }
      if ((days && days.length !== placeIds.length) || new Set(placeIds).size !== placeIds.length) {
        throw new ApiError(422, 'invalid-route');
      }
      await checkRoute(store, tx, uid, placeIds, input.action === 'append-post' ? input.postId : undefined);
      const confirmed=new Set(input.repeatOf);
      if(confirmed.size!==(input.repeatOf?.length??0))throw new ApiError(422,'invalid-route');
      const additions = placeIds.map((placeId, index) => {
        const prior=visitsFor(activities,placeId)[0];
        if(prior && !confirmed.delete(prior.id))throw new ApiError(409,'conflict',{currentRevision:trip.revision});
        const stop = placeStop(writeKey(placeId, input.operationId), placeId);
        const day = days?.[index];
        if (!day) return stop;
        if (!summary.startDate) return { ...stop, dayIndex: day };
        const date = offsetDate(summary.startDate, day - 1);
        if (!date || (summary.endDate && date > summary.endDate)) throw new ApiError(422, 'activity-outside-trip');
        const timing=times?.[index];
        return timing?{...stop,date,time:timing.time,visit:{minutes:timing.minutes}}:{ ...stop, date };
      });
      if(confirmed.size)throw new ApiError(409,'conflict',{currentRevision:trip.revision});
      if(input.action==='append-post' && input.privateNotes){
        const {actorState,savePersonal}=eager??await loadPersonal();
        Object.assign(actorState.stopNotes,notesForNewVisits(additions,input.privateNotes));
        savePersonal();
      }
      activities = [...activities, ...additions];
    }
    if (input.action==='arrive'){
      // This is a personal marker, not a memory, location signal or shared plan edit.
      const {actorState,savePersonal}=eager??await loadPersonal();
      const instant=visitClock();
      const date=new Intl.DateTimeFormat('sv-SE',{timeZone:summary.timezone}).format(instant);
      const scheduled=activities.filter(stop=>stop.date===date || inProgress(stop,summary.timezone,instant));
      if(input.date!==date || !scheduled.some(stop=>stop.id===input.stopId))throw new ApiError(422,'not-today');
      const current=actorState.arrival;
      const live=current?.date===date && scheduled.some(stop=>stop.id===current.stopId)?current:undefined;
      if(live?.operationId!==input.undoOf || (live && live.stopId!==input.stopId) ||
        actorState.visited.includes(input.stopId) || actorState.skipped?.some(row=>row.date===date && row.stopId===input.stopId))
        throw new ApiError(409,'arrival-changed');
      if(input.undoOf)delete actorState.arrival;
      else actorState.arrival={stopId:input.stopId,date,operationId:input.operationId};
      savePersonal();
    }
    if (input.action === 'skip-today') {
      const { actor, actorState } = eager ?? await loadPersonal();
      if (!input.undoOf && process.env.TRIPMATE_SKIP_TODAY === 'off') throw new ApiError(409, 'skip-disabled');
      const instant=visitClock();
      const date = new Intl.DateTimeFormat('sv-SE', { timeZone:summary.timezone }).format(instant);
      const scheduled = new Set(activities.filter(stop => stop.date === date || inProgress(stop,summary.timezone,instant)).map(stop => stop.id));
      if (input.date !== date || !scheduled.has(input.stopId)) throw new ApiError(422, 'not-today');
      // Skip affects only this actor's current local day. It cannot create or erase a visit.
      const skipped = (actorState.skipped ?? []).filter(item => item.date === date && scheduled.has(item.stopId));
      const previous = skipped.find(item => item.stopId === input.stopId);
      if ((actorState.arrival?.date===date && actorState.arrival.stopId===input.stopId) || actorState.visited.includes(input.stopId) || previous?.operationId !== input.undoOf)
        throw new ApiError(409, 'skip-changed');
      const updated = previous ? skipped.filter(item => item !== previous)
        : [...skipped, {stopId:input.stopId,date,operationId:input.operationId}];
      checkTripSize(privateRef.path, { ...actor, skipped:updated, ownerUid:uid }, 'private');
      tx.set(privateRef, { skipped:updated, ownerUid:uid }, {merge:true});
    }
    if (input.action === 'check-in') {
      const { actorState, savePersonal } = eager ?? await loadPersonal();
      const stop = activities.find(item => item.id === input.stopId);
      if (!stop) throw new ApiError(404, 'unavailable');
      const visitedAt = visitClock();
      if(input.arrivalId && (input.undoOf || actorState.arrival?.operationId!==input.arrivalId ||
        actorState.arrival.stopId!==stop.id || actorState.arrival.date!==new Intl.DateTimeFormat('sv-SE',{timeZone:summary.timezone}).format(visitedAt)))
        throw new ApiError(409,'arrival-changed');
      if(!input.undoOf && actorState.arrival?.stopId===stop.id)delete actorState.arrival;
      if (!input.undoOf && actorState.skipped?.some(item=>item.stopId===stop.id && (item.date===stop.date || inProgress(stop,summary.timezone,visitedAt)) &&
          item.date===new Intl.DateTimeFormat('sv-SE', {timeZone:summary.timezone}).format(visitedAt)))
        throw new ApiError(409,'skip-changed');
      if (!input.undoOf && stop.date && !input.confirmedEarly && stop.date > new Intl.DateTimeFormat('sv-SE', { timeZone: summary.timezone }).format(visitedAt)) {
        throw new ApiError(422, 'activity-in-future');
      }
      const entry = store.doc(`beta2Accounts/${uid}/memories/${writeKey(tripId, stop.id)}`);
      const priorMemory = await tx.get(entry);
      if (input.undoOf) {
        // Only the exact, untouched check-in is reversible. Never discard
        // a note, a photo, or a later visit recorded on another device.
        const memory = priorMemory.data();
        if (memory?.checkInId !== input.undoOf || memory.note || memory.mediaIds?.length || memory.revision)
          throw new ApiError(409, 'memory-changed');
        tx.delete(entry);
        actorState.visited = actorState.visited.filter(id => id !== stop.id);
      } else {
        if (!priorMemory.exists) tx.create(entry, { tripId, stopId: stop.id, title: stop.title, placeId: stop.placeId,
          checkInId: input.operationId, visitedAt, note: '', mediaIds: [] });
        actorState.visited = [...new Set([...actorState.visited, stop.id])];
      }
      savePersonal();
    }
    if (input.action === 'accept-suggestion') {
      const suggestion = ref.collection('suggestions').doc(input.suggestionId);
      const row = (await tx.get(suggestion)).data();
      if (!row || row.status !== 'pending') throw new ApiError(404, 'unavailable');
      const editorial=row.editorial && resolveEditorial(row.editorial) ? row.editorial : undefined;
      const prior=visitsFor(activities,row.placeId,undefined,editorial)[0];
      if(prior?.id!==input.repeatOf)throw new ApiError(409,'conflict',{currentRevision:trip.revision});
      if (input.time && !input.day) throw new ApiError(422, 'activity-day-required');
      const date = input.day && summary.startDate ? offsetDate(summary.startDate, input.day - 1) : null;
      if (input.day && summary.startDate && (!date || (summary.endDate && date > summary.endDate))) {
        throw new ApiError(422, 'activity-outside-trip');
      }
      const stopId = writeKey(uid, input.operationId);
      activities = [...activities, { id: stopId, title: row.title, placeId: row.placeId,
        ...(editorial && {editorial}),
        ...(row.photo && { photoSuggestionId:input.suggestionId }),
        ...(!row.placeId && { location: row.title,...(row.coordinates&&{coordinates:row.coordinates}) }), date, dayIndex: date ? null : input.day ?? null, time: input.time ?? null }];
      tx.delete(ref.collection('pendingPlaces').doc(row.slotId ?? row.placeId));
      tx.update(suggestion, { status: 'accepted', stopId });
    }
    if (input.action === 'state') summary.state = input.state;
    if (input.action === 'dates') {
      if ((!input.startDate && input.endDate) || (input.startDate && input.endDate && input.endDate < input.startDate)) {
        throw new ApiError(422, 'invalid-trip-dates');
      }
      // Permit a move or shortening of legacy long trips, but never extend the limit.
      if (tripSpan(input.startDate, input.endDate) > Math.max(maxTripDays, tripSpan(summary.startDate, summary.endDate))) {
        throw new ApiError(422, 'trip-day-limit');
      }
      if ((input.overflow || input.timezone) && process.env.TRIPMATE_CALENDAR_PREVIEW==='off')
        throw new ApiError(422,'invalid-trip-dates');
      if (input.timezone && role!=='OWNER') throw new ApiError(403,'role-denied');
      const changes = calendarChange(activities,summary.startDate,input.startDate,input.endDate,input.overflow);
      if (changes.some(row => (row.outside && !input.overflow) || (row.after.date && !tripStop.shape.date.safeParse(row.after.date).success)))
        throw new ApiError(422,'activity-outside-trip');
      const moved = changes.find(row=>row.changed);
      if (moved) await notify(moved.before.id);
      activities = changes.map(({before,after,changed})=>{
        if (!changed) return after;
        const next:PlanStop = {...after,previousSlot:{
          date:before.date,time:before.time,dayIndex:before.dayIndex ?? null,
          revision:summary.revision+1,source:role==='OWNER'?'OWNER':'EDITOR',
        }};
        if (!next.date && !next.dayIndex) delete next.arrival;
        return next;
      });
      if (input.timezone) summary.timezone=input.timezone;
      summary.startDate = input.startDate;
      summary.endDate = input.endDate;
    }
    if (activities.length > 250) throw new ApiError(422, 'trip-activity-limit');
    // Conflicts are advisory. Preserve the warning in the original receipt on replay.
    const saved = input.action === 'save-stop' ? activities.find(stop => stop.id === input.stopId)
      : input.action === 'accept-suggestion' ? activities.at(-1) : undefined;
    const maxOverlapMinutes = saved ? Math.max(0,...inspectSlot(activities,saved,summary.timezone).overlaps.map(o => o.minutes)) : 0;
    const changesRevision = !contribution;
    if (changesRevision) {
      if(input.action!=='set-time-lock')checkLocks(original,activities,summary.timezone!==trip.timezone);
      if(activities!==original)validateWallTimes(summary.timezone,activities,summary.timezone===trip.timezone?original:[]);
      summary.revision += 1;
      const window = scheduleWindow(summary, activities);
      tx.set(ref, { ...summary, ownerUid: access.ownerUid,
        // A second edit restoring the same dates must not restore earlier consent.
        ...(input.action==='dates' && (trip.endDate!==summary.endDate || trip.startDate!==summary.startDate ||
          trip.timezone!==summary.timezone) && {prepareEpoch:summary.revision}),
        ...((window || trip.scheduleWindow) && { scheduleWindow: window }),
        ...(input.action === 'remove-stop' && { hasRetiredStops: true }) }, { merge: true });
      writePlan(ref, tx, summary, activities,priorOrder);
      if(roster && (input.action==='dates' || tripPointer(tripId,trip,original).throughDay!==tripPointer(tripId,summary,activities).throughDay)){
        refreshPointers(store,tx,tripId,directoryReaders(access.ownerUid,roster),summary,activities);
      }
    }
    const data = operationReceipt.parse({ ...(maxOverlapMinutes && {maxOverlapMinutes}), operationId: input.operationId, status: 'confirmed', revision: summary.revision });
    tx.create(receipt, { ...data, tripId, digest: digest({ tripId, ...input }) });
    if(['save-stop','remove-stop','append-post','append-saved'].includes(input.action))
      changes=planChanges(tripId,original,activities,input.action==='append-post'?input.postId:undefined);
    return data;
  });
  if(changes){
    await Promise.all([afterPlan(store,uid,changes),
      postSource && changes.added?.length?confirmedPostAction(store,uid,postSource,'plan',consent):undefined]);
  }
  return result;
}

export function registerTrips({app,db,member}:ApiScope, visitClock?:()=>number) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips', middleware: [member] as const, security: bearer,
    request: { query: pageQuery.extend({ totals: z.literal('shared').optional(), preferred: entityId.optional(), today:z.iso.date().optional() }) },
    responses: responses(pageOf(tripListEntry), 'Actor trip index with stale entries redacted'),
  }), async c => {
    const uid = c.get('actor').uid;
    const store = db();
    const { totals, cursor, preferred, today } = c.req.valid('query');
    // Avoid a final empty page and a calendar repair for exactly 20 trips.
    // Look ahead on the actor's own directory only, never on trip details.
    const lookAhead = totals || (today && todayIndex());
    const index = await readPage(store.collection(`beta2Accounts/${uid}/trips`), cursor, lookAhead ? pageSize + 1 : pageSize);
    const page = lookAhead ? {
      rows: index.rows.slice(0, pageSize),
      nextCursor: index.rows.length > pageSize ? index.rows[pageSize - 1].id : null,
    } : index;
    const calendar=today && todayIndex() && !totals && (page.nextCursor || cursor);
    const repairing=calendar ? await indexLegacyCalendar(store,uid) : false;
    const candidates=calendar && today && (!cursor || repairing)
      ? await todayCandidates(store,uid,today) : [];
    const items = await store.runTransaction(async transaction => {
      const tx = listReader(store,transaction);
      // The preferred ID is never a grant. Check the actor's own index,
      // then apply the same authorization and projection checks as the page.
      const rows: {id:string}[] = [...page.rows];
      if (preferred && !cursor && page.nextCursor && !rows.some(row=>row.id===preferred)) {
        const row = await transaction.get(store.doc('beta2Accounts/'+uid+'/trips/'+preferred));
        if (row.exists) rows.push(row);
      }
      for(const id of candidates)if(!rows.some(row=>row.id===id))rows.push({id});
      const items=await Promise.all(rows.map(async row => {
        const access = await resolveTripAccess(store, tx, uid, row.id);
        const retainedTrip = access?.role === 'VIEWER'
          ? (await tx.get(store.doc(`beta2Trips/${row.id}/projections/current`))).data() : null;
        if (!access || (access.role === 'VIEWER' && retainedTrip?.revision !== access.trip.revision)) {
          const mine=totals && !access && await leftVoluntarily(store,tx,row.id,uid);
          return { id: row.id, available: false as const,...(mine&&{personalBalance:true as const}) };
        }
        // Only the authorized detail view resolves the original guide.
        const data = { ...(retainedTrip ? retainedTrip.trip : access.trip), id: row.id, source: undefined };
        let summary = retainedTrip ? scheduledSummary(data, retainedTrip.activities) : tripCardSummary(data);
        if (!summary) {
          const plan = (await tx.get(store.doc(`beta2Trips/${row.id}/plans/current`))).data();
          if (!plan || plan.revision !== access.trip.revision) throw new ApiError(503, 'authority-unavailable');
          summary = scheduledSummary(data, plan.activities);
        }
        const shared = totals && tripPermissions.contribute(access.role)
          ? (await optionalDoc(tx,store.doc(`beta2Trips/${row.id}/financial/current`)))?.data() : null;
        return { id: row.id, available: true as const, trip: summary, role: access.role,
          ...(shared && { finances: { budget: shared.budget ?? null, sharedActual: shared.actual ?? {} } }) };
      }));
      // Do not reveal the reason a denied candidate matched a time window.
      return items.filter((entry,i)=>i<page.rows.length || entry.id===preferred ||
        (entry.available && entry.role!=='VIEWER'));
    }, { readOnly: true });
    return c.json({ items, nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(tripCreate) },
    responses: responses(created.extend({ initial: tripReadResult.optional() }), 'Committed trip with its initial plan. Receipt replays return the ID only.'),
  }), async c => {
    const uid = c.get('actor').uid;
    const input = c.req.valid('json');
    const store = db();
    const id = writeKey(uid, input.operationId);
    const source=input.postPlaces?.postId??input.placeOrigin?.postId;
    if(input.savedSchedule?.some(slot=>slot.timing) && !companionEnabled())throw new ApiError(422,'invalid-input');
    let consent:number|undefined;
    const initial = await store.runTransaction(async tx => {
      const receipt = receiptRef(store, uid, input.operationId);
      const record=await readWithConsent(tx,receipt,uid,!!source);
      consent=record.version;
      if (checkReceipt(record.row, input)) return;
      const places = [...new Set(input.postPlaces?.placeIds ?? input.savedPlaceIds)];
      await checkRoute(store, tx, uid, places, input.postPlaces?.postId,input.postPlaces?.addedPlaceId);
      if (input.placeOrigin) await checkPlaceOrigin(store,pageReader(tx),uid,input.placeOrigin,input.firstPlaceId,input.firstLocation);
      if(input.agenda && process.env.TRIPMATE_MANUAL_AGENDA!=='on')throw new ApiError(422,'invalid-input');
      if(input.agenda){
        // The first pin is carried outside the slots. Validate it against
        // the same itinerary destination before accepting dependent stops.
        const pins=await ensurePlaces(store,[
          ...(input.firstPlaceId?[input.firstPlaceId]:[]),
          ...input.agenda.flatMap(slot=>slot.placeId?[slot.placeId]:[]),
        ]);
        if(input.firstPlaceId && pins.get(input.firstPlaceId)?.destination!==input.destination)
          throw new ApiError(409,'conflict');
        const ids=new Set([input.firstPlaceId]);
        for(const slot of input.agenda){
          if(!slot.placeId)continue;
          const place=pins.get(slot.placeId);
          if(!place || !discoverable(place) || place.name!==slot.title || place.destination!==input.destination || ids.has(slot.placeId))
            throw new ApiError(409,'conflict');
          ids.add(slot.placeId);
        }
      }
      if(input.firstCoordinates && !teamIdeas())throw new ApiError(422,'invalid-input');
      if (input.firstPlaceId && !input.agenda) await ensurePlaces(store,[input.firstPlaceId]);
      const second=input.secondEditorial;
      if(second && resolveEditorial(second.source)?.title!==second.title)throw new ApiError(422,'invalid-input');
      if(input.firstEditorial && resolveEditorial(input.firstEditorial)?.title!==input.firstLocation)throw new ApiError(422,'invalid-input');
      const first: PlanStop | null = input.firstPlaceId ? placeStop(id, input.firstPlaceId)
        : input.firstLocation ? { id, ...(input.firstEditorial && {editorial:input.firstEditorial}), title: input.firstLocation, location: input.firstLocation, ...(input.firstCoordinates && {coordinates:input.firstCoordinates}), placeId: null, date: null, time: null } : null;
      const plan = initializeTrip(store, tx, uid, {
        id, title: input.title, destination: input.destination, timezone: input.timezone,
        startDate: input.startDate, endDate: input.endDate, activities: input.agenda?input.agenda.map((slot,i)=>({
          ...(i?{title:slot.title!,placeId:slot.placeId??null}:first!),date:offsetDate(input.startDate!,slot.day-1),
          time:slot.time,dayIndex:null,visit:{minutes:slot.minutes}
        })):[
          ...(first ? [{ ...first, date: input.firstIdea?null:input.startDate, dayIndex: input.startDate || input.firstIdea ? null : 1 }] : []),
          ...(second?[{title:second.title,location:second.title,editorial:second.source,placeId:null,time:null,
            date:input.firstIdea?null:input.startDate,dayIndex:input.startDate || input.firstIdea?null:1}]:[]),
          ...places.filter(placeId => placeId !== input.firstPlaceId).flatMap(placeId => {
            const stop = placeStop(id, placeId);
            const slot = input.savedSchedule?.find(entry => entry.placeId === placeId);
            if (!slot) return [stop];
            if (!input.startDate) stop.dayIndex=slot.day;
            else stop.date=offsetDate(input.startDate,slot.day-1);
            if(slot.timing){
              stop.time=slot.timing.time;
              stop.visit={minutes:slot.timing.minutes};
            }
            return slot.transfer?[travelStop(id,slot.transfer,placeId,input.startDate),stop]:[stop];
          }),
        ],
      });
      // Only an explicitly chosen group budget belongs to the new ledger.
      // Commit with the trip and its receipt so a replay cannot reset it.
      if(input.initialBudgetVnd!==undefined){
        tx.create(store.doc('beta2Trips/'+id+'/financial/current'),{
          budget:{amount:input.initialBudgetVnd,currency:'VND'},
        });
      }
      if(input.postPlaces?.privateNotes){
        const stopNotes=notesForNewVisits(plan.activities,input.postPlaces.privateNotes);
        const personal=store.doc('beta2Trips/'+id+'/private/'+uid);
        const row={ownerUid:uid,stopNotes,visited:[],reminders:[]};
        checkTripSize(personal.path,row,'private');
        tx.create(personal,row);
      }
      tx.create(receipt, { operationId: input.operationId, tripId: id, status: 'confirmed', revision: 1, digest: digest(input) });
      return tripReadResult.parse({...plan,...(teamIdeas() && {teamIdeas:true}),...(groupRounds() && {groupRounds:true})});
    });
    if(initial){
      const changes=planChanges(id,[],initial.activities,input.postPlaces?.postId,input.postPlaces?.addedPlaceId);
      await Promise.all([afterPlan(store,uid,changes),
        source && changes.added?.length?confirmedPostAction(store,uid,source,'plan',consent):undefined]);
    }
    return c.json({ id, initial }, 200);
  });
  app.openapi(createRoute({
    method: 'delete', path: '/v1/trips/{tripId}', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(z.object({ operationId, baseRevision: z.number().int().positive() }).strict()) },
    responses: responses(operationReceipt, 'Trip removed from all authorization entry points'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const input = c.req.valid('json');
    const store = db();
    const result = await store.runTransaction(async tx => {
      const ref = store.doc(`beta2Trips/${tripId}`);
      const row = (await tx.get(ref)).data();
      if (!row || row.ownerUid !== uid) throw new ApiError(404, 'unavailable');
      const fingerprint = { action: 'remove-trip', tripId, ...input };
      const receipt = receiptRef(store, uid, input.operationId);
      const previous = checkReceipt((await tx.get(receipt)).data(), fingerprint);
      if (previous) return operationReceipt.parse(previous);
      if (row.state === 'DELETED') throw new ApiError(404, 'unavailable');
      if (row.revision !== input.baseRevision) throw new ApiError(409, 'conflict', { currentRevision: row.revision });
      await requireSettledTrip(tx, ref);
      const revision = input.baseRevision + 1;
      if(todayIndex())refreshPointers(store,tx,tripId,directoryReaders(uid,await activeTripGrants(store,tx,tripId)));
      tx.set(ref, { ownerUid: uid, state: 'DELETED', revision, deletedAt: Date.now() });
      tx.delete(ref.collection('plans').doc('current'));
      tx.delete(ref.collection('projections').doc('current'));
      const data = operationReceipt.parse({ operationId: input.operationId, revision, status: 'confirmed' });
      tx.create(receipt, { ...data, tripId, kind: 'remove-trip', digest: digest(fingerprint) });
      return data;
    });
    await afterPlan(store,uid,{group:tripId,drop:true});
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/copy', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(z.object({ operationId }).strict()) },
    responses: responses(created, 'Independent trip created from a projection'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const input = c.req.valid('json');
    const store = db();
    const id = writeKey(uid, input.operationId);
    await store.runTransaction(async tx => {
      const receipt = receiptRef(store, uid, input.operationId);
      const fingerprint = { action: 'copy-trip', tripId, ...input };
      if (checkReceipt((await tx.get(receipt)).data(), fingerprint)) return;
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access) throw new ApiError(404, 'unavailable');
      const projection = (await tx.get(store.doc(`beta2Trips/${tripId}/projections/current`))).data();
      if (!projection || projection.revision !== access.trip.revision) throw new ApiError(404, 'unavailable');
      const summary = tripSummary.parse(projection.trip);
      initializeTrip(store, tx, uid, {
        id, title: personalCopyTitle(summary.title), destination: summary.destination, timezone: summary.timezone,
        startDate: summary.startDate, endDate: summary.endDate,
        activities: z.array(tripStop.omit({timeLocked:true,priority:true})).parse(projection.activities),
      });
      tx.create(receipt, { operationId: input.operationId, tripId: id, status: 'confirmed', revision: 1, digest: digest(fingerprint) });
    });
    return c.json({ id }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/apply', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(mutation) },
    responses: responses(operationReceipt, 'Confirmed mutation with optimistic revision check'),
  }), async c => c.json(await applyMutation(db(), c.get('actor').uid, c.req.valid('param').tripId, c.req.valid('json'),visitClock), 200));

  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/private', middleware: [member] as const, security: bearer,
    request: { params: tripParams },
    responses: responses(privateTrip, 'Private notes, reminders and check-ins belonging to this actor'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const store = db();
    const personal = await store.runTransaction(async tx => {
      const role = await resolveTripAccess(store, tx, uid, tripId);
      if (!role || !tripPermissions.contribute(role.role)) throw new ApiError(404, 'unavailable');
      const row = (await tx.get(store.doc(`beta2Trips/${tripId}/private/${uid}`))).data();
      return privateTrip.parse({arrival:row?.arrival, ...(row?.skipped && {skipped:row.skipped}), reminders: row?.reminders ?? [], stopNotes: row?.stopNotes ?? {}, visited: row?.visited ?? [] });
    }, { readOnly: true });
    return c.json({...personal,observedAt:(visitClock??Date.now)()}, 200);
  });
  registerProposalPhoto({app,member,db});
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/suggestions', middleware: [member] as const, security: bearer,
    request: { params: tripParams, query: pageQuery.extend({ status: z.enum(['pending', 'accepted','skipped']).optional() }) },
    responses: responses(pageOf(suggestion), 'Member suggestions'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const store = db();
    const { cursor, status } = c.req.valid('query');
    const result = await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access || !tripPermissions.contribute(access.role)) throw new ApiError(404, 'unavailable');
      const suggestions = store.collection(`beta2Trips/${tripId}/suggestions`);
      const page = await readPage(status ? suggestions.where('status', '==', status) : suggestions, cursor, undefined, tx);
      const plan = page.rows.some(doc => doc.data().stopId)
        ? (await tx.get(store.doc(`beta2Trips/${tripId}/plans/current`))).data() : undefined;
      const reader=pageReader(tx);
      return { items: await Promise.all(page.rows.map(async doc => {
        const row = doc.data();
        const votes: string[] = row.votes ?? [];
        const stop = plan?.activities.find((item: PlanStop) => item.id === row.stopId);
        let hasPhoto:true|undefined;
        if(row.photo && row.status!=='skipped' && (!row.stopId || stop?.photoSuggestionId===doc.id)){
          try{
            if(!row.photoBy || await enabledAuthor(store,row.photoBy,uid,reader)){
              await checkPhoto(store,reader,uid,row.photo,row.placeId,row.title);
              hasPhoto=true;
            }
          }catch(error){
            if(!(error instanceof ApiError && error.status===404))throw error;
          }
        }
        const editorial=row.editorial && resolveEditorial(row.editorial) ? row.editorial : undefined;
        return suggestion.parse({ ...row, editorial, hasPhoto, id: doc.id, votes: votes.length, supported: votes.includes(writeKey(uid, doc.id)), stop });
      })), nextCursor: page.nextCursor };
    }, { readOnly: true });
    return c.json(result, 200);
  });
  // The daily prompt can offer public places, never an album or a note.
  // Keep the actor's trip membership check in the same private read.
  const memoryPlace=placeHint.pick({id:true,name:true,destination:true});
  app.openapi(createRoute({
    method:'get',path:'/v1/account/memory-places',middleware:[member] as const,security:bearer,
    request:{query:pageQuery},responses:responses(pageOf(memoryPlace),'Public place labels from my accessible memories'),
  }),async c=>{
    const uid=c.get('actor').uid,store=db(),{cursor}=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      const reader=listReader(store,tx);
      const query=store.collection('beta2Accounts/'+uid+'/memories').select('tripId','placeId');
      const page=await readPage(query,cursor,undefined,tx);
      const resolved=await knownPlaces(store,page.rows.map(row=>row.get('placeId')));
      const choices=await Promise.all(page.rows.map(async row=>{
        const place=resolved.get(row.get('placeId'));
        if(!place || !discoverable(place))return null;
        const access=await resolveTripAccess(store,reader,uid,row.get('tripId'));
        return access && tripPermissions.contribute(access.role) ? memoryPlace.parse(place) : null;
      }));
      const unique=new Map(choices.flatMap(place=>place?[[place.id,place] as const]:[]));
      return {items:[...unique.values()],nextCursor:page.nextCursor};
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/memories', middleware: [member] as const, security: bearer,
    request: { query: pageQuery.extend({ tripId: entityId.optional() }) },
    responses: responses(pageOf(memory), 'Private album and footprint entries'),
  }), async c => {
    const uid = c.get('actor').uid;
    const store = db();
    const { tripId, cursor } = c.req.valid('query');
    const collection = store.collection(`beta2Accounts/${uid}/memories`);
    const result = await store.runTransaction(async tx => {
      const reader = listReader(store,tx);
      const page = await readPage(tripId ? collection.where('tripId', '==', tripId) : collection, cursor, undefined, tx);
      const items = await Promise.all(page.rows.map(async row => {
        const data = row.data();
        const access = await resolveTripAccess(store, reader, uid, data.tripId);
        if (!access || !tripPermissions.contribute(access.role)) return null;
        return memory.parse({
          ...data, id: row.id, timezone: access.trip.timezone,
          canDetach: process.env.TRIPMATE_ALBUM_DETACH !== 'off' && data.mediaIds?.length ? true : undefined,
          // Profile cards and footprints are outside TripWorkspace. Listen
          // only to the caller's own grant, never a different member's data.
          role: tripId || process.env.TRIPMATE_ALBUM_SIGNALS === 'off' ? undefined : access.role,
        });
      }));
      return { items: items.filter(item => item !== null), nextCursor: page.nextCursor };
    }, { readOnly: true });
    return c.json(result, 200);
  });
}
