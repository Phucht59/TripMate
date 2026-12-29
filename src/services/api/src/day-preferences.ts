import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer,maxTripDays,operationId} from '@tripmate/api-contract';
import {tripParams} from '@tripmate/api-contract/journey';
import {usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import {digest} from './digest.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {resolveTripAccess,scheduleThroughDay,tripPermissions} from './trip-access.ts';
import type {PlanStop} from './trip-write.ts';

// One private document per active grant. Never write an activity or change the
// shared trip revision just because a member muted a suggestion.
const dayKey=z.union([z.iso.date(),z.string().regex(/^Ngày [1-9]\d{0,2}$/)]);
const version=z.string().regex(/^[a-f0-9]{64}$/);
const preferences=z.object({
  version,askOnly:z.boolean(),rest:z.array(dayKey).max(maxTripDays),muted:z.array(dayKey).max(maxTripDays),
  prepareThrough:z.iso.date().nullable().optional(),
});
const edit=z.object({
  operationId,expected:version,baseRevision:z.number().int().positive(),
  change:z.discriminatedUnion('kind',[
    z.strictObject({kind:z.literal('askOnly'),enabled:z.boolean()}),
    z.strictObject({kind:z.literal('prepare'),enabled:z.boolean()}),
    z.strictObject({kind:z.literal('rest'),day:dayKey,enabled:z.boolean()}),
    z.strictObject({kind:z.literal('muted'),day:dayKey,enabled:z.boolean()}),
    z.strictObject({kind:z.literal('reset')}),
  ]),
}).strict();

function requirePreview(){
  if(!usesFirebaseEmulators() || process.env.GCLOUD_PROJECT!=='demo-tripmate-foundation' ||
    process.env.VITE_TRIPMATE_COMPANION!=='on' || process.env.VERCEL || process.env.TRIPMATE_ENV==='production')
    throw new ApiError(404,'unavailable');
}

// A derived schedule window is not an agreed end date. Keep the final day
// inclusive at the destination, including when UTC has already changed days.
const tripDate=z.iso.date();
function preparationLimit(trip:FirebaseFirestore.DocumentData){
  const {timezone}=trip;
  const start=tripDate.safeParse(trip.startDate),end=tripDate.safeParse(trip.endDate);
  if(trip.automaticEnd || !start.success || !end.success || end.data<start.data ||
    typeof timezone!=='string' || !timezone)return null;
  try{
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:timezone}).format(Date.now());
    return end.data>=today?end.data:null;
  }catch{return null;}
}

async function snapshot(store:Firestore,tx:Transaction,uid:string,tripId:string){
  const access=await resolveTripAccess(store,tx,uid,tripId);
  if(!access || !tripPermissions.editPlan(access.role) || access.trip.state!=='OPEN')throw new ApiError(404,'unavailable');
  const {trip,grantVersion,ownerUid}=access;
  const scope=digest([uid,tripId,ownerUid,trip.ownerEpoch??0,grantVersion]);
  const ref=store.doc('beta2Accounts/'+uid+'/dayPreferences/'+tripId);
  const row=(await tx.get(ref)).data();
  const current=preferences.parse(row?.scope===scope ? row : {version:scope,askOnly:false,rest:[],muted:[]});
  current.prepareThrough??=null;
  const previous=current.version;
  const revoked=!!current.prepareThrough && (current.askOnly || current.prepareThrough!==preparationLimit(trip) ||
    (row?.prepareEpoch??0)!==(trip.prepareEpoch??0));
  if(revoked){
    current.prepareThrough=null;
    current.version=digest([scope,previous,'prepare-revoked']);
  }
  return {ref,scope,trip,current,previous,revoked};
}

export function registerDayPreferences({app,db,member}:ApiScope){
  const path='/v1/trips/{tripId}/day-preferences';
  app.openapi(createRoute({path,middleware:[member] as const,security:bearer,method:'get',request:{params:tripParams},
    responses:responses(preferences,'Private day and suggestion choices for this trip in Companion preview'),
  }),async c=>{
    requirePreview();
    const store=db(),uid=c.get('actor').uid,{tripId}=c.req.valid('param');
    const result=await store.runTransaction(async tx=>{
      const {ref,scope,current,revoked}=await snapshot(store,tx,uid,tripId);
      // Persist on first observation so restoring an old date cannot revive consent.
      if(revoked)tx.set(ref,{...current,scope});
      return current;
    });
    return c.json(result,200);
  });
  app.openapi(createRoute({path,middleware:[member] as const,security:bearer,method:'post',request:{params:tripParams,body:jsonBody(edit)},
    responses:responses(preferences,'Update a private Companion choice without changing the shared plan'),
  }),async c=>{
    requirePreview();
    const store=db(),uid=c.get('actor').uid,{tripId}=c.req.valid('param'),input=c.req.valid('json');
    const result=await store.runTransaction(async tx=>{
      const {ref,scope,trip,current,previous,revoked}=await snapshot(store,tx,uid,tripId);
      const nextVersion=digest([scope,input]);
      // The same request can be retried after a lost response, never replayed over a later edit.
      if(current.version===nextVersion)return current;
      const change=input.change;
      if(input.expected!==previous || trip.revision!==input.baseRevision ||
        (revoked && change.kind==='prepare' && change.enabled)){
        // Commit the revocation even when declining a stale activation request.
        if(revoked)tx.set(ref,{...current,scope});
        return null;
      }
      const next={...current,version:nextVersion};
      if(change.kind==='prepare'){
        if(change.enabled && current.askOnly)throw new ApiError(409,'conflict');
        next.prepareThrough=change.enabled?preparationLimit(trip):null;
        if(change.enabled && !next.prepareThrough)throw new ApiError(422,'prepare-unavailable');
      }else if(change.kind==='askOnly'){
        next.askOnly=change.enabled;
        if(change.enabled)next.prepareThrough=null;
      }else if(change.kind==='reset'){
        next.askOnly=false;
        next.prepareThrough=null;
        next.rest=[];
        next.muted=[];
      }else{
        const plan=(await tx.get(store.doc('beta2Trips/'+tripId+'/plans/current'))).data();
        if(plan?.revision!==trip.revision || !Array.isArray(plan?.activities))throw new ApiError(409,'conflict');
        const rows:PlanStop[]=plan.activities;
        const end=trip.endDate??scheduleThroughDay(trip)??rows.reduce((day,stop)=>stop.date && stop.date>day?stop.date:day,trip.startDate);
        const lastIndex=Math.min(maxTripDays,Math.max(1,...rows.map(stop=>stop.dayIndex??0)));
        const inTrip=(day:string)=>trip.startDate
          ? day>=trip.startDate && day<=end && !day.startsWith('Ngày ')
          : day.startsWith('Ngày ') && Number(day.slice(5))<=lastIndex;
        if(!inTrip(change.day))throw new ApiError(422,'activity-outside-trip');
        if(change.kind==='rest' && change.enabled && rows.some(stop=>
          stop.date===change.day || (!trip.startDate && stop.dayIndex===Number(change.day.slice(5)))))
          throw new ApiError(409,'conflict');
        const days=new Set(current[change.kind].filter(inTrip));
        if(change.enabled)days.add(change.day);
        else days.delete(change.day);
        next[change.kind]=[...days].sort();
      }
      tx.set(ref,{...next,scope,...(next.prepareThrough && {prepareEpoch:trip.prepareEpoch??0})});
      return next;
    });
    if(!result)throw new ApiError(409,'conflict');
    return c.json(result,200);
  });
}
