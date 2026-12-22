import { createRoute } from '@hono/zod-openapi';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer,pageQuery,entityId} from '@tripmate/api-contract';
import {taskBoard,taskInput,tripParams} from '@tripmate/api-contract/journey';
import {acknowledgement,digest,writeKey} from './accounts.ts';
import {readPage} from './community.ts';
import {participants} from './expenses.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {blocked,resolveTripAccess,teamIdeas,tripPermissions} from './trip-access.ts';
import {offsetDate,type PlanStop} from './trip-write.ts';
import {checkReceipt,receiptRef} from './trips.ts';

export const taskMember=(owner:string,epoch:number|undefined,person:string,version?:string)=>
  digest([owner,epoch??0,person,version]);

async function team(db:Firestore,tx:Transaction,tripId:string,ownerUid:string,epoch?:number){
  const versions=new Map<string,string>();
  const people=await participants(db,tx,tripId,ownerUid,versions);
  return people.map(uid=>({uid,id:taskMember(ownerUid,epoch,uid,versions.get(uid))}));
}

export function registerTasks({app,db,member}:ApiScope){
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/team-tasks',middleware:[member] as const,security:bearer,
    request:{params:tripParams,query:pageQuery.extend({suggestionId:entityId.optional()})},responses:responses(taskBoard,'Shared assignments with deadlines derived from the current activity date'),
  }),async c=>{
    if(!teamIdeas())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const {cursor,suggestionId}=c.req.valid('query');
    const store=db();
    const result=await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
      const root=store.doc('beta2Trips/'+tripId);
      const roster=await team(store,tx,tripId,access.ownerUid,access.trip.ownerEpoch);
      const profiles=await tx.getAll(...roster.map(person=>store.doc('beta2Accounts/'+person.uid)));
      const members=roster.map((person,i)=>({...person,name:profiles[i].data()?.displayName??'Thành viên'}));
      const tasks=root.collection('teamTasks');
      const page=await readPage(suggestionId ? tasks.where('suggestionId','==',suggestionId) : tasks,cursor,20,tx);
      const plan=page.rows.length?(await tx.get(root.collection('plans').doc('current'))).data():undefined;
      if(page.rows.length && plan?.revision!==access.trip.revision)throw new ApiError(409,'conflict');
      const items=page.rows.map(doc=>{
        const row=doc.data();
        const person=members.find(item=>item.id===row.member);
        const stop=plan?.activities.find((item:PlanStop)=>item.id===row.stopId);
        return {...row,id:doc.id,assignee:person?.name??null,mine:person?.uid===uid,activity:stop?.title??null,
          due:stop?.date?offsetDate(stop.date,-row.daysBefore):null};
      });
      return taskBoard.parse({items,nextCursor:page.nextCursor,members:tripPermissions.editPlan(access.role)?members:[]});
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/team-tasks',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(taskInput)},responses:responses(acknowledgement,'Assign one lead task per accepted idea or update its completion'),
  }),async c=>{
    if(!teamIdeas())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const input=c.req.valid('json');
    const store=db();
    await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
      const receipt=receiptRef(store,uid,input.operationId);
      const intent={type:'team-task',tripId,...input};
      if(checkReceipt((await tx.get(receipt)).data(),intent))return;
      if(access.trip.state!=='OPEN')throw new ApiError(403,'trip-closed');
      const root=store.doc('beta2Trips/'+tripId);
      const id=input.suggestionId;
      const target=root.collection('teamTasks').doc(id);
      const canEdit=tripPermissions.editPlan(access.role);
      if(input.action==='assign' && !canEdit)throw new ApiError(403,'role-denied');
      const row=(await tx.get(target)).data();
      if(input.expected!==(row?.version??'initial'))throw new ApiError(409,'conflict');
      const version=writeKey(uid,input.operationId);
      const memberId=taskMember(access.ownerUid,access.trip.ownerEpoch,uid,access.grantVersion);
      const notice=(person:string)=>store.doc('beta2Accounts/'+person+'/notifications/'+writeKey(tripId,'task-'+id));
      if(input.action==='assign'){
        const [suggestion,plan]=await tx.getAll(root.collection('suggestions').doc(id),root.collection('plans').doc('current'));
        const stopId=suggestion.data()?.stopId;
        if(!stopId || suggestion.data()?.status!=='accepted' || !plan.data()?.activities.some((item:PlanStop)=>item.id===stopId))
          throw new ApiError(404,'unavailable');
        if(access.trip.revision!==input.baseRevision || plan.data()?.revision!==input.baseRevision)throw new ApiError(409,'conflict');
        const people=await team(store,tx,tripId,access.ownerUid,access.trip.ownerEpoch);
        const person=people.find(item=>item.id===input.member);
        if(!person || await blocked(store,tx,uid,person.uid))throw new ApiError(409,'membership-changed');
        if(row && row.uid!==person.uid)tx.delete(notice(row.uid));
        tx.set(target,{version,stopId,suggestionId:id,uid:person.uid,member:person.id,title:input.title,daysBefore:input.daysBefore,done:false});
        tx.set(notice(person.uid),{type:'schedule',targetId:tripId,taskId:id,actor:uid,stopId,read:false,createdAt:Date.now()});
      }else{
        if(!row || (!canEdit && memberId!==row.member))throw new ApiError(403,'role-denied');
        tx.update(target,{done:input.done,version});
        if(input.done)tx.delete(notice(row.uid));
        else tx.set(notice(row.uid),{type:'schedule',targetId:tripId,taskId:id,actor:uid,stopId:row.stopId,read:false,createdAt:Date.now()});
      }
      tx.create(target.collection('events').doc(version),{...input,actor:uid,createdAt:Date.now()});
      tx.update(root,{decisionVersion:version});
      tx.create(receipt,{operationId:input.operationId,tripId,status:'confirmed',digest:digest(intent)});
    });
    return c.json({ok:true as const},200);
  });
}
