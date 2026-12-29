import { createRoute } from '@hono/zod-openapi';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer,pageQuery,entityId} from '@tripmate/api-contract';
import {usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import {standaloneTaskId,taskBoard,taskInput,tripParams} from '@tripmate/api-contract/journey';
import {acknowledgement,digest,writeKey} from './accounts.ts';
import {readPage} from './community.ts';
import {participants} from './expenses.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {blocked,resolveTripAccess,teamIdeas,tripPermissions} from './trip-access.ts';
import {offsetDate,type PlanStop} from './trip-write.ts';
import {checkReceipt,receiptRef} from './trips.ts';

export function standaloneTasksEnabled(){
  return teamIdeas() && usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    process.env.VITE_TRIPMATE_COMPANION==='on' && !process.env.VERCEL && process.env.TRIPMATE_ENV!=='production';
}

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
    request:{params:tripParams,query:pageQuery.extend({suggestionId:entityId.optional(),taskId:standaloneTaskId.optional()})},responses:responses(taskBoard,'Shared assignments due relative to an activity or the start of a trip'),
  }),async c=>{
    if(!teamIdeas())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const {cursor,suggestionId,taskId}=c.req.valid('query');
    const standalone=standaloneTasksEnabled();
    if(taskId && (!standalone || suggestionId))throw new ApiError(404,'unavailable');
    const store=db();
    const result=await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
      const root=store.doc('beta2Trips/'+tripId);
      const roster=await team(store,tx,tripId,access.ownerUid,access.trip.ownerEpoch);
      const profiles=await tx.getAll(...roster.map(person=>store.doc('beta2Accounts/'+person.uid)));
      const members=roster.map((person,i)=>({...person,name:profiles[i].data()?.displayName??'Thành viên'}));
      const tasks=root.collection('teamTasks');
      const page=await readPage(taskId ? tasks.where('taskId','==',taskId)
        : suggestionId ? tasks.where('suggestionId','==',suggestionId) : tasks,cursor,20,tx);
      const rows=page.rows.filter(doc=>!doc.get('taskId') || standalone);
      const plan=rows.length?(await tx.get(root.collection('plans').doc('current'))).data():undefined;
      if(rows.length && plan?.revision!==access.trip.revision)throw new ApiError(409,'conflict');
      const refs=[...new Set(rows.flatMap(doc=>doc.get('dependsOn')?[doc.get('dependsOn') as string]:[]))];
      const dependencies=new Map((refs.length?await tx.getAll(...refs.map(id=>tasks.doc(id))):[]).map(doc=>[doc.id,doc.data()]));
      const items=rows.map(doc=>{
        const row=doc.data();
        const person=members.find(item=>item.id===row.member);
        const backup=members.find(item=>item.id===row.backup);
        const parent=dependencies.get(row.dependsOn);
        const stop=plan?.activities.find((item:PlanStop)=>item.id===row.stopId);
        return {...row,id:doc.id,assignee:person?.name??null,mine:person?.uid===uid,activity:stop?.title??null,
          backup:backup?.name??null,offered:!!row.offered,
          canTake:!row.done && backup?.uid===uid && (!person || !!row.offered),
          ...(tripPermissions.editPlan(access.role)&&{backupId:backup?.id,leadId:person?.id}),
          ...(row.dependsOn && {dependency:{id:row.dependsOn,title:parent?.title??'Việc không còn trong nhóm',done:!!parent?.done}}),
          due:row.taskId ? offsetDate(access.trip.startDate,-row.daysBefore) : stop?.date?offsetDate(stop.date,-row.daysBefore):null};
      });
      return taskBoard.parse({items,nextCursor:page.nextCursor,members:tripPermissions.editPlan(access.role)?members:[]});
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/team-tasks',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(taskInput)},responses:responses(acknowledgement,'Assign a trip task or update its completion'),
  }),async c=>{
    if(!teamIdeas())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const input=c.req.valid('json');
    if(input.taskId && !standaloneTasksEnabled())throw new ApiError(404,'unavailable');
    const store=db();
    await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
      const receipt=receiptRef(store,uid,input.operationId);
      const intent={type:'team-task',tripId,...input};
      if(checkReceipt((await tx.get(receipt)).data(),intent))return;
      if(access.trip.state!=='OPEN')throw new ApiError(403,'trip-closed');
      const root=store.doc('beta2Trips/'+tripId);
      const id=input.taskId??input.suggestionId;
      if(!id)throw new ApiError(422,'unavailable');
      const target=root.collection('teamTasks').doc(id);
      const canEdit=tripPermissions.editPlan(access.role);
      if(input.action==='assign' && !canEdit)throw new ApiError(403,'role-denied');
      const row=(await tx.get(target)).data();
      if(row && row.taskId!==input.taskId)throw new ApiError(404,'unavailable');
      if(input.expected!==(row?.version??'initial'))throw new ApiError(409,'conflict');
      const version=writeKey(uid,input.operationId);
      const memberId=taskMember(access.ownerUid,access.trip.ownerEpoch,uid,access.grantVersion);
      const notice=(person:string)=>store.doc('beta2Accounts/'+person+'/notifications/'+writeKey(tripId,'task-'+id));
      const reminder=(stopId:string|null)=>({type:'schedule',targetId:tripId,taskId:id,actor:uid,stopId,read:false,createdAt:Date.now()});
      const ensureReopenable=async()=>{
        const children=await tx.get(root.collection('teamTasks').where('dependsOn','==',id));
        if(children.docs.some(child=>child.get('done')))throw new ApiError(409,'conflict');
      };
      if(input.action==='assign'){
        const planRef=root.collection('plans').doc('current');
        const [plan,suggestion]=input.taskId ? [await tx.get(planRef)] :
          await tx.getAll(planRef,root.collection('suggestions').doc(id));
        const stopId=input.taskId ? null : suggestion?.data()?.stopId;
        if(!input.taskId && (!stopId || suggestion?.data()?.status!=='accepted' ||
          !plan.data()?.activities.some((item:PlanStop)=>item.id===stopId)))throw new ApiError(404,'unavailable');
        if(input.taskId && input.dependsOn)throw new ApiError(409,'conflict');
        if(access.trip.revision!==input.baseRevision || plan.data()?.revision!==input.baseRevision)throw new ApiError(409,'conflict');
        const people=await team(store,tx,tripId,access.ownerUid,access.trip.ownerEpoch);
        const person=people.find(item=>item.id===input.member);
        if(!person || await blocked(store,tx,uid,person.uid))throw new ApiError(409,'membership-changed');
        const backup=people.find(item=>item.id===input.backup);
        if(input.backup && (!backup || await blocked(store,tx,uid,backup.uid) || await blocked(store,tx,person.uid,backup.uid)))
          throw new ApiError(409,'membership-changed');
        if(row?.done)await ensureReopenable();
        const visited=new Set([id]);
        let parent=input.dependsOn;
        while(parent){
          if(visited.has(parent) || visited.size>20)throw new ApiError(409,'conflict');
          visited.add(parent);
          const doc=await tx.get(root.collection('teamTasks').doc(parent));
          if(!doc.exists || doc.get('taskId'))throw new ApiError(409,'conflict');
          parent=doc.get('dependsOn');
        }
        if(row && row.uid!==person.uid)tx.delete(notice(row.uid));
        if(row?.offered && row.backupUid!==person.uid)tx.delete(notice(row.backupUid));
        tx.set(target,{version,stopId,suggestionId:input.suggestionId??null,...(input.taskId && {taskId:id}),uid:person.uid,member:person.id,title:input.title,daysBefore:input.daysBefore,done:false,
          ...(input.dependsOn && {dependsOn:input.dependsOn}),...(backup && {backup:backup.id,backupUid:backup.uid})});
        tx.set(notice(person.uid),reminder(stopId));
      }else if(input.action==='done'){
        if(!row || (!canEdit && memberId!==row.member))throw new ApiError(403,'role-denied');
        if(input.done && row.dependsOn && !(await tx.get(root.collection('teamTasks').doc(row.dependsOn))).get('done'))
          throw new ApiError(409,'conflict');
        if(!input.done && row.done)await ensureReopenable();
        const people=await team(store,tx,tripId,access.ownerUid,access.trip.ownerEpoch);
        tx.update(target,{done:input.done,version,offered:false});
        if(row.offered)tx.delete(notice(row.backupUid));
        if(input.done || !people.some(item=>item.id===row.member))tx.delete(notice(row.uid));
        else tx.set(notice(row.uid),reminder(row.stopId));
      }else{
        if(!row || row.done)throw new ApiError(409,'conflict');
        const people=await team(store,tx,tripId,access.ownerUid,access.trip.ownerEpoch);
        const lead=people.find(item=>item.id===row.member);
        const backup=people.find(item=>item.id===row.backup);
        if(input.action==='take'){
          if(backup?.id!==memberId)throw new ApiError(403,'role-denied');
          if(lead && (!row.offered || await blocked(store,tx,uid,lead.uid)))throw new ApiError(409,'conflict');
          tx.update(target,{version,uid,member:memberId,backup:null,backupUid:null,offered:false});
          tx.delete(notice(row.uid));
          tx.set(notice(uid),reminder(row.stopId));
        }else{
          if(lead?.id!==memberId)throw new ApiError(403,'role-denied');
          const offered=input.action==='offer';
          if(offered===!!row.offered || (offered && (!backup || await blocked(store,tx,uid,backup.uid))))throw new ApiError(409,'conflict');
          tx.update(target,{version,offered});
          if(offered)tx.set(notice(row.backupUid),reminder(row.stopId));
          else tx.delete(notice(row.backupUid));
        }
      }
      tx.create(target.collection('events').doc(version),{...input,actor:uid,createdAt:Date.now()});
      tx.update(root,{decisionVersion:version});
      tx.create(receipt,{operationId:input.operationId,tripId,status:'confirmed',digest:digest(intent)});
    });
    return c.json({ok:true as const},200);
  });
}
