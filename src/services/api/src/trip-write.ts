import {adminEnabled} from './admin/access.ts';
import { checkTripSize } from './trip-size.ts';
import {tripPointer} from './today-index.ts';
import {scheduleWindow} from './trip-access.ts';
import { randomUUID } from 'node:crypto';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { localClockIssue, localClockValue, tripStop, tripSummary, type previousSlot } from '@tripmate/api-contract';
import {usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import type { z } from 'zod';
import { ApiError } from './http.ts';

export type TripSummary = z.infer<typeof tripSummary>;
export type PlanStop = z.infer<typeof tripStop> & { alternativeId?:string; sharedNote?: string; photoSuggestionId?: string; previousSlot?: z.infer<typeof previousSlot> };

export function offsetDate(date: string | null, days: number) {
  if (!date) return null;
  const value = new Date(date + 'T00:00:00.000Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

// Only the last route edit can be undone. Keep no notes or private data in this snapshot.
export type PriorOrder = {
  actor:string; first:string;
  slots:(Pick<PlanStop,'id'|'time'|'arrival'> & {duration?:PlanStop['visit']|null;calendar?:{date:string|null;dayIndex:number|null;alternativeId?:string}})[];
};
function writeViewerPlan(ref: FirebaseFirestore.DocumentReference, tx: Transaction, summary: TripSummary, activities: PlanStop[]) {
  const publicView = ref.collection('projections').doc('current');
  const projection = {
    revision: summary.revision,
    trip: tripSummary.omit({ source: true }).parse(summary),
    activities: activities.map(activity => tripStop.parse(activity)),
  };
  checkTripSize(publicView.path, projection, 'plan');
  tx.set(publicView, projection);
}

export function writePlan(ref: FirebaseFirestore.DocumentReference, tx: Transaction, summary: TripSummary, activities: PlanStop[], priorOrder?:PriorOrder) {
  // Calendar moves can carry an old instant via object spread. It never
  // identifies a different local time, even in a zone with the same offset.
  if(activities.some(stop=>stop.occurrence!==undefined)){
    activities=activities.map(stop=>{
      if(stop.occurrence===undefined || (localClockIssue(summary.timezone,stop.date,stop.time)==='repeated' &&
        localClockValue(summary.timezone,stop.date,stop.time,stop.occurrence)===stop.occurrence))return stop;
      const clean={...stop};
      delete clean.occurrence;
      return clean;
    });
  }
  // Never leave a dangling link when another editor schedules or removes the idea.
  if(activities.some(s=>s.alternativeId)){
    const ideas=new Set(activities.filter(s=>!s.date && !s.dayIndex && !s.time).map(s=>s.id));
    activities=activities.map(stop=>{
      if(!stop.alternativeId || (stop.time && (stop.date || stop.dayIndex) && ideas.has(stop.alternativeId)))return stop;
      const clean={...stop};
      delete clean.alternativeId;
      return clean;
    });
  }
  const plan = { revision: summary.revision, activities, ...(priorOrder && {priorOrder}),
    ...(adminEnabled() && {placeIds:[...new Set(activities.flatMap(row=>row.placeId?[row.placeId]:[]))]}) };
  const saved = ref.collection('plans').doc('current');
  checkTripSize(saved.path, plan, 'plan');
  writeViewerPlan(ref, tx, summary, activities);
  tx.set(saved, plan);
}

export function allowClockChoice(){
  return process.env.VITE_TRIPMATE_COMPANION==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !process.env.VERCEL && process.env.TRIPMATE_ENV!=='production' && usesFirebaseEmulators();
}

// Keep legacy activities editable. Validate only newly assigned local start times.
export function validateWallTimes(zone:string,after:Omit<PlanStop,'id'>[],before:PlanStop[]=[]) {
  const explicit=allowClockChoice();
  if(process.env.TRIPMATE_LOCAL_CLOCK==='off' && !explicit)return;
  const previous=new Map(before.map(stop=>[stop.id,stop]));
  for(const stop of after){
    const old=previous.get((stop as Partial<PlanStop>).id??'');
    if(!stop.date || !stop.time || (old?.time===stop.time && old.date===stop.date && old.occurrence===stop.occurrence))continue;
    const issue=localClockValue(zone,stop.date,stop.time,stop.occurrence);
    if(issue==='gap')throw new ApiError(422,'clock-gap');
    if(explicit && issue==='repeated')throw new ApiError(422,'clock-choice');
  }
}

export function initializeTrip(db: Firestore, tx: Transaction, ownerUid: string, input: {
  id: string; title: string; destination: string; timezone: string; startDate: string | null;
  endDate: string | null; source?: TripSummary['source']; activities: Omit<PlanStop, 'id'>[];
}) {
  const { activities, ...payload } = input;
  validateWallTimes(input.timezone,activities);
  const summary = tripSummary.parse({ ...payload, revision: 1, state: 'OPEN' });
  const ref = db.doc(`beta2Trips/${input.id}`);
  const window = scheduleWindow(summary, activities);
  tx.create(ref, { ...summary, ownerUid, ...(window && {scheduleWindow:window}) });
  const ids=activities.map(()=>randomUUID());
  const remap=new Map(activities.map((activity,i)=>[(activity as Partial<PlanStop>).id,ids[i]]));
  const stops=activities.map(({arrival,...activity},i)=>{
    const from=arrival && remap.get(arrival.from);
    return {...activity,id:ids[i],...(arrival && from && {arrival:{...arrival,from}})};
  });
  writePlan(ref, tx, summary, stops);
  tx.set(db.doc(`beta2Accounts/${ownerUid}/trips/${input.id}`), tripPointer(input.id,summary,stops));
  return { role: 'OWNER' as const, trip: summary, activities: stops };
}

export async function prepareRevision(db: Firestore, tx: Transaction, tripId: string, current: FirebaseFirestore.DocumentData, baseRevision: number) {
  if (current.revision !== baseRevision) throw new ApiError(409, 'conflict', { currentRevision: current.revision });
  const ref = db.doc(`beta2Trips/${tripId}`);
  const saved = ref.collection('plans').doc('current');
  const plan = (await tx.get(saved)).data();
  if (plan?.revision !== baseRevision) throw new ApiError(503, 'authority-unavailable');
  const summary = tripSummary.parse({ ...current, id: tripId, revision: baseRevision + 1 });
  // The existing expense API advances the shared revision. A financial edit
  // does not replace itinerary content or consume the last route undo.
  return (financeVersion?: string) => {
    const window = scheduleWindow(summary, plan.activities);
    tx.update(ref, { revision: summary.revision, ...(window && {scheduleWindow:window}), ...(financeVersion && {financeVersion}) });
    tx.update(saved, { revision: summary.revision });
    // Rebuild the allowlisted projection so a stale or missing viewer document
    // is never promoted to a matching revision on a financial edit.
    writeViewerPlan(ref, tx, summary, plan.activities);
  };
}
