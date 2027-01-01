import {refreshPointers} from './today-index.ts';
import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, pageQuery, tripSummary } from '@tripmate/api-contract';
import { calendarChange, tripParams } from '@tripmate/api-contract/journey';
import { priceFit,rankedDates, roundHistory, roundInput, roundOverview, setup, voteWindow, type Setup, type Answer } from '@tripmate/api-contract/rounds';
import { pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, writeKey } from './accounts.ts';
import { readPage } from './community.ts';
import { participants } from './expenses.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { resolveTripAccess, tripPermissions, groupRounds } from './trip-access.ts';
import { checkLocks, checkReceipt, receiptRef } from './trips.ts';
import { type PlanStop, validateWallTimes, writePlan } from './trip-write.ts';

type Overview=z.infer<typeof roundOverview>;
type Round={
  id:string;state:'draft'|'open'|'closed'|'final'|'cancelled';setup:Setup;
  ownerEpoch?:number;roster:string[];version:string;result?:NonNullable<Overview['round']>['result'];
};
type Vote={answer:Answer;version:string};

async function authorized(db:Firestore,tx:Transaction,uid:string,id:string) {
  if(!groupRounds()) throw new ApiError(404,'unavailable');
  const access=await resolveTripAccess(db,tx,uid,id);
  if(!access || !tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
  return access;
}

async function snapshot(db:Firestore,tx:Transaction,uid:string,id:string,access:Awaited<ReturnType<typeof authorized>>,clock:()=>number) {
  const root=db.doc('beta2Trips/'+id);
  const ref=root.collection('rounds').doc('current');
  const stored=(await tx.get(ref)).data() as Round|undefined;
  // Never expose a private draft or revive ballots left behind by a transfer
  // while the group feature was disabled.
  const row=stored && ((stored.ownerEpoch??0)===(access.trip.ownerEpoch??0) ||
    stored.state==='final' || stored.state==='cancelled') ? stored : undefined;
  const grants=new Map<string,string>();
  const people=await participants(db,tx,id,access.ownerUid,grants);
  const token=(person:string)=>digest([access.ownerUid,access.trip.ownerEpoch??0,person,grants.get(person)]);
  const roster=people.map(token);
  const eligible=people.filter(person=>row?.roster.includes(token(person)));
  const version=digest([row?.version,roster]);
  const votes=root.collection('rounds').doc(row?.id ?? 'initial').collection('answers');
  const answers=eligible.length ? await tx.getAll(...eligible.map(person=>votes.doc(token(person)))) : [];
  const mine=answers.find(doc=>doc.id===token(uid))?.data() as Vote|undefined;
  const all=answers.flatMap(doc=>doc.exists ? [(doc.data() as Vote).answer] : []);
  const missing=eligible.filter((_,i)=>!answers[i].exists);
  const counts=row?.setup.options.map((_,i)=>all.filter(answer=>answer.choices.includes(i)).length) ?? [];
  const dates=row ? rankedDates(row.setup,all) : [];
  const now=clock();
  const state=row?.state==='open' && (row.setup.deadline??0)<=now ? 'closed' : row?.state;
  const fit=row && state==='closed' && eligible.includes(uid) && eligible.length===row.roster.length && eligible.length>=6
    ?priceFit(row.setup.options,all):undefined;
  return {fit,root,ref,row,people,roster,eligible,version,missing,mine,counts,dates,now,state,vote:votes.doc(token(uid))};
}

// Execute inside the ownership transaction, after all other reads. Keep
// the original in the API-only collection, outside the public history.
export async function retireRoundOnTransfer(root:FirebaseFirestore.DocumentReference,tx:Transaction,
  actor:string,version:string,epoch:number){
  if(!groupRounds())return;
  const ref=root.collection('rounds').doc('current');
  const row=(await tx.get(ref)).data() as Round|undefined;
  if(!row || row.state==='final'||row.state==='cancelled'||(row.ownerEpoch??0)!==epoch)return;
  const now=Date.now();
  tx.create(root.collection('rounds').doc(row.id),{...row,retiredAt:now});
  if(row.state!=='draft'){
    const id=String(9999999999999-now).padStart(13,'0')+'_'+row.id;
    tx.create(root.collection('roundHistory').doc(id),{id,state:'cancelled',cause:'transfer',
      options:row.setup.options,createdAt:now});
  }
  tx.create(root.collection('roundAudit').doc(version),{action:'transfer',actor,round:row.id,createdAt:now});
  tx.delete(ref);
  tx.update(root,{decisionVersion:version});
}

export function registerRounds({app,db,member}:ApiScope,clock:()=>number=Date.now){
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/rounds',middleware:[member] as const,security:bearer,
    request:{params:tripParams},responses:responses(roundOverview,'Group choices, aggregate availability and my own answer'),
  }),async c=>{
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const store=db();
    const response=await store.runTransaction(async tx=>{
      const access=await authorized(store,tx,uid,tripId);
      const {fit,row,version,now,state,eligible,mine,missing,counts,dates}=await snapshot(store,tx,uid,tripId,access,clock);
      if(!row || (state==='draft' && access.role!=='OWNER')) return {now,version,round:null};
      const names=missing.length ? await tx.getAll(...missing.map(person=>store.doc('beta2Accounts/'+person))) : [];
      return {now,version,round:{id:row.id,state,setup:row.setup,eligible:eligible.includes(uid),
        expected:mine?.version??'initial',mine:mine?.answer??null,total:eligible.length,
        ...(fit?.some(Boolean) && {priceFit:fit}),missing:names.map(doc=>doc.data()?.displayName ?? 'Thành viên'),counts,dates,result:row.result}};
    },{readOnly:true});
    return c.json(roundOverview.parse(response),200);
  });
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/rounds/history',middleware:[member] as const,security:bearer,
    request:{params:tripParams,query:pageQuery},responses:responses(pageOf(roundHistory),'Closed group decisions'),
  }),async c=>{
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const {cursor}=c.req.valid('query');
    const store=db();
    const response=await store.runTransaction(async tx=>{
      await authorized(store,tx,uid,tripId);
      const page=await readPage(store.collection('beta2Trips/'+tripId+'/roundHistory'),cursor,20,tx);
      return {items:page.rows.map(doc=>roundHistory.parse(doc.data())),nextCursor:page.nextCursor};
    },{readOnly:true});
    return c.json(response,200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/rounds',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(roundInput)},responses:responses(acknowledgement,'Update a decision round atomically'),
  }),async c=>{
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const input=c.req.valid('json');
    const store=db();
    await store.runTransaction(async tx=>{
      const access=await authorized(store,tx,uid,tripId);
      const receipt=receiptRef(store,uid,input.operationId);
      const intent={type:'group-round',tripId,...input};
      if(checkReceipt((await tx.get(receipt)).data(),intent)) return;
      if(access.trip.state!=='OPEN') throw new ApiError(403,'trip-closed');
      const owner=access.role==='OWNER';
      if(!owner && input.action!=='answer' && input.action!=='suggest') throw new ApiError(403,'role-denied');
      const {ref,row,people,roster,eligible,version,mine,counts,dates,now,state,vote,root}=await snapshot(store,tx,uid,tripId,access,clock);
      if(input.action!=='answer' && version!==input.expected) throw new ApiError(409,'conflict');
      const next=writeKey(uid,input.operationId);
      if(input.action==='draft'){
        if(row && state!=='final' && state!=='cancelled' && state!=='draft')throw new ApiError(409,'conflict');
        if(input.setup.deadline!==null && !voteWindow(input.setup.start,access.trip.timezone,now).accepts(input.setup.deadline))
          throw new ApiError(422,'deadline-ended');
        tx.set(ref,{id:next,version:next,state:'draft',ownerEpoch:access.trip.ownerEpoch??0,setup:input.setup,roster:[]});
      }else{
        if(!row || state==='final' || state==='cancelled') throw new ApiError(409,'conflict');
        const save=(changes:Partial<Round>)=>tx.update(ref,{...changes,version:next});
        const archive=(status:'final'|'cancelled',result?:Round['result'])=>{
          const id=String(9999999999999-now).padStart(13,'0')+'_'+row.id;
          if(state!=='draft') tx.create(root.collection('roundHistory').doc(id),{id,state:status,createdAt:now,
            options:row.setup.options,...(result && {result})});
          save({state:status,...(result && {result})});
        };
        switch(input.action){
          case 'open':
            if(state!=='draft' || !voteWindow(row.setup.start,access.trip.timezone,now).accepts(row.setup.deadline))
              throw new ApiError(409,'deadline-ended');
            save({state:'open',roster});
            break;
          case 'close':
            if(state!=='open')throw new ApiError(409,'conflict');
            save({state:'closed'});
            break;
          case 'cancel':
            if(state==='draft')tx.delete(ref);
            else archive('cancelled');
            break;
          case 'suggest':{
            if(state!=='open')throw new ApiError(409,'deadline-ended');
            if(!eligible.includes(uid) || (!owner && !row.setup.suggestions))throw new ApiError(403,'role-denied');
            const update=setup.safeParse({...row.setup,options:[...row.setup.options,input.option]});
            if(!update.success)throw new ApiError(422,'invalid-option');
            save({setup:update.data});
            break;
          }
          case 'answer':{
            if(state!=='open')throw new ApiError(409,'deadline-ended');
            if(!eligible.includes(uid))throw new ApiError(403,'role-denied');
            if(row.id!==input.round || input.expected!==(mine?.version??'initial'))throw new ApiError(409,'conflict');
            const answer=input.answer;
            if(!answer.choices.length || (!row.setup.multiple && answer.choices.length!==1) ||
              answer.choices.some(i=>i>=row.setup.options.length) ||
              (answer.affordability && answer.affordability.length>row.setup.options.length) ||
              [...answer.free,...answer.busy,...(answer.possible??[])].some(range=>range.start<row.setup.start || range.end>row.setup.end))
              throw new ApiError(422,'invalid-answer');
            tx.set(vote,{answer,version:next});
            save({});
            break;
          }
          case 'finalize':{
            if(state!=='closed' || access.trip.revision!==input.baseRevision) throw new ApiError(409,'conflict');
            const date=dates.find(item=>item.start===input.start);
            const highest=Math.max(...counts);
            if(!date?.available || !highest || counts[input.choice]!==highest ||
              ((counts.filter(count=>count===highest).length>1 || date.available<eligible.length) && !input.reason))
              throw new ApiError(422,'decision-required');
            const plan=(await tx.get(root.collection('plans').doc('current'))).data();
            if(!plan || plan.revision!==input.baseRevision) throw new ApiError(409,'conflict');
            const summary=tripSummary.parse({...access.trip,id:tripId,revision:input.baseRevision+1,
              startDate:date.start,endDate:date.end});
            const before:PlanStop[]=plan.activities;
            const moves=calendarChange(before,access.trip.startDate,date.start,date.end);
            if(moves.some(move=>move.outside))throw new ApiError(422,'activity-outside-trip');
            const after:PlanStop[]=moves.map(move=>move.changed ? {...move.after,previousSlot:{
              date:move.before.date,time:move.before.time,dayIndex:move.before.dayIndex??null,
              revision:summary.revision,source:'OWNER',
            }} : move.before);
            checkLocks(before,after,false);
            validateWallTimes(summary.timezone,after,before);
            const choice=row.setup.options[input.choice];
            if(row.setup.kind==='destination')summary.destination=choice;
            else {
              if(after.length>=250)throw new ApiError(422,'trip-activity-limit');
              after.push({id:next,title:choice,placeId:null,time:null,date:null});
            }
            tx.update(root,{...summary});
            writePlan(root,tx,summary,after);
            refreshPointers(store,tx,tripId,people,summary,after);
            archive('final',{choice,start:date.start,end:date.end,reason:input.reason,createdAt:now,revision:summary.revision});
            for(const person of eligible.filter(person=>person!==uid)){
              tx.set(store.doc('beta2Accounts/'+person+'/notifications/'+writeKey('round',row.id)),{
                type:'schedule',targetId:tripId,actor:uid,roundId:row.id,createdAt:now,read:false,
              });
            }
            break;
          }
        }
      }
      tx.update(root,{decisionVersion:next});
      tx.create(root.collection('roundAudit').doc(next),{action:input.action,actor:uid,round:input.action==='draft'?next:row!.id,createdAt:now});
      tx.create(receipt,{operationId:input.operationId,tripId,status:'confirmed',digest:digest(intent)});
    });
    return c.json({ok:true as const},200);
  });
}
