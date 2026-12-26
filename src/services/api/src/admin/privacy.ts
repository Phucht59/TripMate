import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer,operationId} from '@tripmate/api-contract';
import {cancelDeletion,caseId,exportGrant,privacyRequest,staffRegion} from '@tripmate/api-contract/admin';
import {digest} from '../digest.ts';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {adminEnabled,staffOnly} from './access.ts';
import type {WorkItem} from './policy.ts';

const unavailable=()=>new ApiError(404,'request-unavailable');
const fifteenMinutes=15*60_000;
const work=(db:Firestore,id:string)=>db.doc('adminCases/'+id);
const details=(db:Firestore,id:string)=>db.doc('adminPrivacy/'+id);
const request=(db:Firestore,uid:string)=>db.doc('accountDeletionRequests/'+uid);
const deletionCode=(receipt:string)=>'DL-'+digest(['deletion',receipt]).slice(0,20).toUpperCase();
const accountAction=(uid:string,operation:string)=>digest(['data-request',uid,operation]);
async function createRequest(db:Firestore,tx:Transaction,id:string,uid:string,purpose:'export'|'deletion',
  now:number,deadline:number,session?:number){
  const region=staffRegion.safeParse((await tx.get(db.doc('adminSupportScopes/'+uid))).get('region')).data??'VN';
  const ref=work(db,id);
  const item:WorkItem={id,kind:'privacy',region,title:purpose==='export'?'Bản sao dữ liệu cá nhân':'Yêu cầu xóa tài khoản',
    priority:'P1',state:'received',version:1,updatedAt:now,dueAt:deadline,closed:false,assignee:null,evidence:[id]};
  tx.create(ref,item);
  tx.create(ref.collection('history').doc('1'),{version:1,at:now,action:'receive'});
  tx.create(details(db,id),{purpose,createdAt:now,deadline,uid,...(session!==undefined && {session}),
    verification:purpose==='export'?'session':'email'});
  note(db,tx,id,'receive',purpose,now);
}
function note(db:Firestore,tx:Transaction,id:string,action:string,reason:string,at:number){
  tx.create(db.collection('adminAudit').doc(),{action,at,actor:'request-owner',roles:[],target:id,
    reason,outcome:'allowed',correlationId:id,version:1});
}
// Same transaction as OTP consumption. The tracking receipt never enters a staff document.
export async function trackDeletion(db:Firestore,tx:Transaction,uid:string,receipt:string,status:string){
  if(!adminEnabled() || status!=='requested')return;
  const id=deletionCode(receipt);
  if(!(await tx.get(details(db,id))).exists){
    const now=Date.now();
    await createRequest(db,tx,id,uid,'deletion',now,now+86400000);
  }
  return id;
}
export async function readPrivacy(db:Firestore,tx:Transaction,id:string){
  const row=(await tx.get(details(db,id))).data();
  if(!row)return;
  let state=row.deadline>Date.now()?'available':'expired';
  if(row.purpose==='deletion'){
    if(row.cancelledAt)state='cancelled';
    else{
      const current=(await tx.get(request(db,row.uid))).data();
      if(!current || current.requestCode!==id)throw unavailable();
      state=current.status;
    }
  }
  return privacyRequest.parse({...row,state});
}
export async function checkExport(db:Firestore,uid:string,session:number,id?:string){
  if(!adminEnabled())return;
  if(!caseId.safeParse(id).success)throw unavailable();
  const row=(await details(db,id!).get()).data();
  if(!row || row.purpose!=='export' || row.uid!==uid || row.session!==session)throw unavailable();
  if(!(row.deadline>Date.now()))throw new ApiError(410,'export-expired');
}
export function registerDataRequests({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'post',path:'/v1/account/exports',middleware,security:bearer,
    request:{body:jsonBody(z.object({operationId}).strict())},responses:responses(exportGrant,'Short-lived owner-only export session')}),async c=>{
    const store=db(),{uid,auth_time}=c.get('actor'),input=c.req.valid('json');
    const grant=await store.runTransaction(async tx=>{
      const now=Date.now();
      const receipt=store.doc('adminReceipts/'+accountAction(uid,input.operationId));
      const slot=store.doc('adminExportSessions/'+uid);
      const [prior,active]=await tx.getAll(receipt,slot);
      if(prior.exists){
        if(prior.get('purpose')!=='export' || prior.get('session')!==auth_time)throw unavailable();
        const result=exportGrant.parse(prior.get('result'));
        if(result.expiresAt<=now)throw new ApiError(410,'export-expired');
        return result;
      }
      let result;
      if(active.exists && active.get('expiresAt')>now && active.get('session')===auth_time){
        result=exportGrant.parse(active.data());
      }else{
        result={id:'DL-'+receipt.id.slice(0,20).toUpperCase(),expiresAt:now+fifteenMinutes};
        await createRequest(store,tx,result.id,uid,'export',now,result.expiresAt,auth_time);
        tx.set(slot,{...result,session:auth_time});
      }
      tx.create(receipt,{purpose:'export',result,session:auth_time,at:now});
      return result;
    });
    return c.json(grant,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/account/deletion/cancel',middleware,security:bearer,
    request:{body:jsonBody(cancelDeletion)},responses:responses(z.object({ok:z.literal(true)}),'Withdraw a pending request')}),async c=>{
    const store=db(),{uid}=c.get('actor'),input=c.req.valid('json');
    await store.runTransaction(async tx=>{
      const receipt=store.doc('adminReceipts/'+accountAction(uid,input.operationId));
      const [prior,entry,meta]=await tx.getAll(receipt,request(store,uid),details(store,input.id));
      if(prior.exists){
        if(prior.get('purpose')!=='cancel' || prior.get('id')!==input.id)throw unavailable();
        return;
      }
      if(!meta.exists || meta.get('purpose')!=='deletion' || meta.get('uid')!==uid)throw unavailable();
      const now=Date.now();
      if(!meta.get('cancelledAt')){
        if(entry.get('requestCode')!==input.id || !entry.get('receiptId'))throw unavailable();
        if(entry.get('status')!=='requested')throw new ApiError(409,'request-processing');
        tx.update(meta.ref,{cancelledAt:now});
        tx.set(store.doc('beta2DeletionStatus/'+entry.get('receiptId')),{status:'cancelled'});
        tx.delete(entry.ref);
        note(store,tx,input.id,'cancel','deletion',now);
      }
      tx.create(receipt,{purpose:'cancel',id:input.id,at:now});
    });
    return c.json({ok:true as const},200);
  });
}
