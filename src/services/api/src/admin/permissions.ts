import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,Transaction,Query,QueryDocumentSnapshot} from 'firebase-admin/firestore';
import {bearer,entityId} from '@tripmate/api-contract';
import {caseId,logSearch,logEvent,logPage,staffIdentity,staffList,staffChange,reviewAccess,
  type StaffIdentity} from '@tripmate/api-contract/admin';
import {digest} from '../digest.ts';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {audit,expiredAuditRead,requireStaff,staffOnly,staffRef,sessionRef,staffSchema} from './access.ts';
import type {WorkItem} from './policy.ts';

const management=(staff:StaffIdentity)=>staff.roles.includes('access') && staff.regions.includes('VN');
function project(raw:unknown){
  const stored=staffSchema.parse(raw);
  return staffIdentity.parse({id:stored.id,enabled:stored.enabled,roles:stored.roles,regions:stored.regions,version:stored.version});
}
async function protectLastAdmin(db:Firestore,tx:Transaction,before:StaffIdentity,after:StaffIdentity){
  if(!before.enabled || !management(before) || (after.enabled && management(after)))return;
  const q=db.collection('adminStaff').where('enabled','==',true).where('roles','array-contains','access');
  const admins=await tx.get(q);
  if(!admins.docs.some(doc=>doc.id!==before.id && management(project(doc.data()))))
    throw new ApiError(409,'last-access-admin');
}

export async function applyAccess(db:Firestore,tx:Transaction,staff:StaffIdentity,item:WorkItem){
  const change=reviewAccess.parse((await tx.get(db.collection('adminAccessChanges').doc(item.id))).data());
  if(!staff.roles.includes('review') || !staff.regions.includes('VN') || staff.id===change.before.id ||
    change.before.id!==change.after.id || item.proposer===staff.id || !item.proposer)throw new ApiError(403,'approval-denied');
  const target=staffRef(db,change.before.id);
  const [latest,requester]=await tx.getAll(target,staffRef(db,item.proposer));
  if(!requester.exists || !requester.get('enabled') || !management(project(requester.data())))
    throw new ApiError(403,'proposer-inactive');
  const current=project(latest.data());
  if(current.version!==change.before.version || change.after.version!==current.version+1)
    throw new ApiError(409,'staff-version-changed',{currentRevision:current.version});
  await protectLastAdmin(db,tx,current,change.after);
  const key=await tx.get(db.collection('adminKeys').doc(current.id));
  tx.update(target,{...change.after,enrollUntil:change.after.enabled && !key.exists?Date.now()+15*60000:0});
  tx.delete(sessionRef(db,current.id));
  tx.delete(db.collection('adminChallenges').doc(current.id));
}

export function registerPermissions({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'get',path:'/v1/admin/staff',middleware,security:bearer,
    request:{query:z.object({after:entityId.optional()}).strict()},
    responses:responses(staffList,'Provisioned staff, excluding credentials and session data')}),async c=>{
    const store=db(),{after}=c.req.valid('query');
    const data=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      if(!management(staff))throw new ApiError(403,'access-admin-required');
      let q=store.collection('adminStaff').orderBy('id');
      if(after)q=q.startAfter(after);
      const rows=await tx.get(q.limit(31));
      const items=rows.docs.slice(0,30).map(row=>project(row.data()));
      audit(c,store,tx,staff,{action:'list-staff',target:'directory',outcome:'allowed',reason:'staff-directory'});
      return {items,next:rows.size>30?items.at(-1)!.id:null};
    });
    return c.json(data,200);
  });

  app.openapi(createRoute({method:'post',path:'/v1/admin/staff/changes',middleware,security:bearer,
    request:{body:jsonBody(staffChange)},responses:responses(z.object({id:caseId}),'Submit a scoped access change')}),async c=>{
    const store=db(),input=c.req.valid('json');
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx,true);
      if(!management(staff))throw new ApiError(403,'access-admin-required');
      const receipt=store.collection('adminReceipts').doc(digest([staff.id,input.operationId]));
      const last=(await tx.get(receipt)).data();
      const fingerprint=digest(input);
      if(last){
        if(last.digest!==fingerprint)throw new ApiError(409,'changed-intent');
        return {id:caseId.parse(last.result.id)};
      }
      const row=await tx.get(staffRef(store,input.target));
      if(!row.exists)throw new ApiError(404,'staff-unavailable');
      const before=project(row.data());
      if(before.version!==input.expectedVersion)throw new ApiError(409,'conflict',{currentRevision:before.version});
      const after=staffIdentity.parse({id:before.id,enabled:input.enabled,roles:input.roles,regions:input.regions,
        version:before.version+1});
      await protectLastAdmin(store,tx,before,after);
      if(input.target===staff.id)throw new ApiError(403,'self-change-denied');
      const id='PQ-'+fingerprint.slice(0,16).toUpperCase();
      const at=Date.now();
      const item:WorkItem={id,kind:'access',priority:'P1',state:'pending',closed:false,region:'VN',
        title:after.enabled?'Điều chỉnh quyền nhân viên':'Thu hồi quyền nhân viên',version:1,
        dueAt:at+86400000,updatedAt:at,assignee:staff.id,proposer:staff.id,target:before.id,evidence:[]};
      const ref=store.collection('adminCases').doc(id);
      tx.create(ref,item);
      tx.create(store.collection('adminAccessChanges').doc(id),{before,after,reason:input.reason});
      tx.create(ref.collection('history').doc('1'),{version:1,action:'submit',at});
      tx.create(receipt,{digest:fingerprint,at,result:{id}});
      audit(c,store,tx,staff,{action:'propose-access',target:id,version:1,reason:input.reason,outcome:'allowed',
        before:before.roles.join(','),after:after.enabled?after.roles.join(','):'disabled'});
      return {id};
    });
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'get',path:'/v1/admin/staff/changes/{id}',middleware,security:bearer,
    request:{params:z.object({id:caseId})},responses:responses(reviewAccess,'Review access changes before confirmation')}),async c=>{
    const store=db(),{id}=c.req.valid('param');
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      if(!management(staff) && !(staff.roles.includes('review') && staff.regions.includes('VN')))
        throw new ApiError(403,'access-review-required');
      const raw=await tx.get(store.collection('adminAccessChanges').doc(id));
      if(!raw.exists)throw new ApiError(404,'unavailable');
      audit(c,store,tx,staff,{action:'read-access-proposal',target:id,outcome:'allowed',reason:'review-access'});
      return reviewAccess.parse(raw.data());
    });
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/audit/search',middleware,security:bearer,
    request:{body:jsonBody(logSearch)},responses:responses(logPage,'Redacted audit search, 25 rows per page')}),async c=>{
    const store=db(),filter=c.req.valid('json');
    const page=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx,true);
      if(!management(staff))throw new ApiError(403,'access-admin-required');
      let query:Query=store.collection('adminAudit');
      if(filter.case)query=query.where('target','==',filter.case);
      if(filter.actor)query=query.where('actor','==',filter.actor);
      if(filter.action)query=query.where('action','==',filter.action);
      if(filter.from)query=query.where('at','>=',filter.from);
      if(filter.until)query=query.where('at','<',filter.until);
      query=query.orderBy('at','desc');
      const now=Date.now();
      if(filter.cursor){
        const cursor=await tx.get(store.collection('adminAudit').doc(filter.cursor));
        if(!cursor.exists || expiredAuditRead(cursor.data()!,now))throw new ApiError(404,'cursor-unavailable');
        query=query.startAfter(cursor);
      }
      const visible:QueryDocumentSnapshot[]=[];
      while(visible.length<26){
        const snapshot=await tx.get(query.limit(26));
        visible.push(...snapshot.docs.filter(row=>!expiredAuditRead(row.data(),now)));
        if(snapshot.size<26)break;
        query=query.startAfter(snapshot.docs[25]);
      }
      audit(c,store,tx,staff,{action:'search-audit',target:filter.case??'directory',reason:'staff-audit',outcome:'allowed'});
      return {items:visible.slice(0,25).map(row=>logEvent.parse(row.data())),
        next:visible.length>25?visible[24].id:null};
    });
    return c.json(page,200);
  });
}
