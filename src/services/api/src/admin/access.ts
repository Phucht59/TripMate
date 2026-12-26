import {createHash,randomBytes} from 'node:crypto';
import {getCookie,setCookie,deleteCookie} from 'hono/cookie';
import type {Context} from 'hono';
import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {staffIdentity,staffSession,passkeyRequest,passkeyReply,type StaffIdentity,type StaffRole,type AdminModule} from '@tripmate/api-contract/admin';
import type {AuthenticationResponseJSON,RegistrationResponseJSON} from '@simplewebauthn/server';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../lib/firebase-admin.mjs';
import {ApiError,problem,jsonBody,responses,type ApiScope,type ApiEnv} from '../http.ts';

const grants:Record<StaffRole,AdminModule[]>={
  support:['AD-02','AD-03','AD-07'], moderation:['AD-03','AD-05'],
  places:['AD-04','AD-05'], analysis:['AD-06','AD-09'],
  operations:['AD-02','AD-03','AD-04','AD-05','AD-06','AD-07','AD-08','AD-09'],
  review:['AD-02','AD-03','AD-04','AD-05','AD-06','AD-07','AD-10'], access:['AD-10'],
};
export function modules(staff:StaffIdentity):AdminModule[]{
  return [...new Set<AdminModule>(['AD-01',...staff.roles.flatMap(role=>grants[role])])].sort();
}
export function adminEnabled(){
  return process.env.TRIPMATE_ADMIN==='on' && usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation';
}
export const staffOnly:ApiScope['member']=async (c,next)=>{
  if(!adminEnabled())return problem(c,404,'route-not-found');
  return next();
};
type Ctx=Context<ApiEnv>;
const rpID='localhost';
const expectedOrigin='https://localhost:4173';
const cookieName='__Secure-tripmate-staff';
const cookiePath='/v1/admin';
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
const ttl=30*60_000;
const fresh=3*60_000;
const sessionSchema=z.object({
  hash:z.string(),version:z.number(),authTime:z.number(),expiresAt:z.number(),confirmUntil:z.number(),
});
export const staffSchema=staffIdentity.extend({enrollUntil:z.number().optional()});
const passkey=z.object({id:z.string(),publicKey:z.string(),counter:z.number().int().nonnegative()});
export const staffRef=(db:Firestore,uid:string)=>db.collection('adminStaff').doc(uid);
export const sessionRef=(db:Firestore,uid:string)=>db.collection('adminSessions').doc(uid);
const keyRef=(db:Firestore,uid:string)=>db.collection('adminKeys').doc(uid);

export async function staffRecord(db:Firestore,tx:Transaction,uid:string){
  const actor=staffSchema.safeParse((await tx.get(staffRef(db,uid))).data());
  if(!actor.success || !actor.data.enabled || uid!==actor.data.id)throw new ApiError(403,'staff-required');
  return actor.data;
}

export async function requireStaff(c:Ctx,db:Firestore,tx:Transaction,stepUp=false){
  const actor=c.get('actor');
  const uid=actor.uid;
  const [staff,raw]=await Promise.all([staffRecord(db,tx,uid),tx.get(sessionRef(db,uid))]);
  const session=sessionSchema.safeParse(raw.data());
  const token=getCookie(c,cookieName);
  const now=Date.now();
  if(!token || !session.success || session.data.hash!==hash(token) || session.data.version!==staff.version ||
     session.data.expiresAt<=now || session.data.authTime!==actor.auth_time)throw new ApiError(403,'staff-session-required');
  if(stepUp && session.data.confirmUntil<=now)throw new ApiError(403,'staff-confirmation-required');
  return {staff,session:session.data};
}
// A QA retention window for staff reads only. Never infer a decision's
// retention policy from its age or from an arbitrary expiresAt field.
const readActions=['support-status','privacy-status','view-evidence','view-photo','review-content',
  'list-staff','read-access-proposal','search-audit'];
const readWindow=30*86400000;
export function auditExpiry(action:string,at:number){
  return adminEnabled() && readActions.includes(action)?{expiresAt:at+readWindow}:{};
}
export function expiredAuditRead(row:{action?:string;at?:number;expiresAt?:number},now:number){
  if(!adminEnabled() || !row.action || !readActions.includes(row.action))return false;
  // Older QA rows predate the explicit expiry field.
  const expiry=row.expiresAt??(typeof row.at==='number'?row.at+readWindow:Infinity);
  return typeof expiry==='number' && expiry<=now;
}
// Local maintenance only. There is no HTTP handler and no caller-supplied
// database, cutoff, action list or deletion count.
export async function purgeExpiredAuditReads(target?:string){
  if(!adminEnabled())throw new Error('QA emulator required');
  const app=getFirebaseAdmin();
  if(app.projectId!=='demo-tripmate-foundation')throw new Error('QA emulator required');
  const db:Firestore=app.db;
  const now=Date.now();
  return db.runTransaction(async (tx:Transaction)=>{
    let query=db.collection('adminAudit').where('action','in',readActions).where('at','<=',now-readWindow);
    if(target)query=query.where('target','==',target);
    const page=await tx.get(query.orderBy('at').limit(25));
    let count=0;
    for(const row of page.docs){
      if(!expiredAuditRead(row.data(),now))continue;
      tx.delete(row.ref);
      count++;
    }
    return count;
  });
}
export function audit(c:Ctx,db:Firestore,tx:Transaction,staff:StaffIdentity,event:{
  action:string;target:string;reason:string;outcome:'allowed'|'denied'|'conflict';
  before?:string;after?:string;version?:number;
}){
  const at=Date.now();
  tx.create(db.collection('adminAudit').doc(),{
    correlationId:c.get('requestId'),actor:staff.id,roles:staff.roles,at,...event,...auditExpiry(event.action,at),
  });
}

export function registerStaff({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'get',path:'/v1/admin/session',security:bearer,middleware,
    responses:responses(staffSession,'Staff session and currently granted workspaces')}),async c=>{
    const store=db();
    const view=await store.runTransaction(async tx=>{
      try{
        const {staff,session}=await requireStaff(c,store,tx);
        const {expiresAt,confirmUntil}=session;
        return {active:true as const,staff:staffIdentity.parse({id:staff.id,roles:staff.roles,regions:staff.regions,
          enabled:staff.enabled,version:staff.version}),modules:modules(staff),expiresAt,confirmUntil};
      }catch(error){
        if(!(error instanceof ApiError) || error.code!=='staff-session-required')throw error;
        const uid=c.get('actor').uid;
        return {active:false as const,enroll:!(await tx.get(keyRef(store,uid))).exists};
      }
    },{readOnly:true});
    return c.json(view,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/session/start',security:bearer,middleware,
    responses:responses(passkeyRequest,'One-use passkey challenge')}),async c=>{
    const store=db(),actor=c.get('actor');
    const {generateRegistrationOptions,generateAuthenticationOptions}=await import('@simplewebauthn/server');
    const request=await store.runTransaction(async tx=>{
      const staff=await staffRecord(store,tx,actor.uid);
      const key=(await tx.get(keyRef(store,actor.uid))).data();
      const now=Date.now();
      if(!key && (!staff.enrollUntil || staff.enrollUntil<=now || now-actor.auth_time*1000>fresh))
        throw new ApiError(403,'staff-enrollment-required');
      const options=key
        ?await generateAuthenticationOptions({rpID,allowCredentials:[{id:passkey.parse(key).id}],userVerification:'required'})
        :await generateRegistrationOptions({rpID,rpName:'TripMate Admin',userName:actor.uid,
          userID:new TextEncoder().encode(hash(actor.uid)),attestationType:'none',
          authenticatorSelection:{userVerification:'required',residentKey:'preferred'}});
      const kind=key?'authenticate' as const:'enroll' as const;
      tx.set(store.collection('adminChallenges').doc(actor.uid),{kind,challenge:options.challenge,
        version:staff.version,authTime:actor.auth_time,expiresAt:now+90_000});
      return {kind,options:{...options}};
    });
    return c.json(request,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/session/finish',security:bearer,middleware,
    request:{body:jsonBody(passkeyReply)},responses:responses(z.object({active:z.boolean()}),'Confirm user verification')}),async c=>{
    const store=db(),actor=c.get('actor'),uid=actor.uid;
    const {credential}=c.req.valid('json');
    const {verifyRegistrationResponse,verifyAuthenticationResponse}=await import('@simplewebauthn/server');
    const token=randomBytes(32).toString('base64url');
    const valid=await store.runTransaction(async tx=>{
      const staff=await staffRecord(store,tx,uid);
      const challengeRef=store.collection('adminChallenges').doc(uid);
      const [challengeSnap,keySnap]=await tx.getAll(challengeRef,keyRef(store,uid));
      const row=challengeSnap.data(),now=Date.now();
      if(!row || row.expiresAt<=now || row.authTime!==actor.auth_time || row.version!==staff.version)
        throw new ApiError(403,'staff-challenge-expired');
      tx.delete(challengeRef);
      const expected={expectedOrigin,expectedRPID:rpID,expectedChallenge:row.challenge,requireUserVerification:true};
      let saved:z.infer<typeof passkey> | undefined;
      try{
        if(row.kind==='enroll' && !keySnap.exists && (staff.enrollUntil??0)>now){
          const result=await verifyRegistrationResponse({...expected,response:credential as unknown as RegistrationResponseJSON});
          if(result.verified){
            const key=result.registrationInfo.credential;
            saved={id:key.id,counter:key.counter,publicKey:Buffer.from(key.publicKey).toString('base64url')};
          }
        }else if(row.kind==='authenticate' && keySnap.exists){
          const key=passkey.parse(keySnap.data());
          const result=await verifyAuthenticationResponse({...expected,response:credential as unknown as AuthenticationResponseJSON,
            credential:{...key,publicKey:new Uint8Array(Buffer.from(key.publicKey,'base64url'))}});
          if(result.verified)saved={...key,counter:result.authenticationInfo.newCounter};
        }
      }catch{ /* A failed response also consumes the challenge. */ }
      audit(c,store,tx,staff,{action:row.kind,target:uid,reason:'staff-verification',outcome:saved?'allowed':'denied'});
      if(!saved)return false;
      tx.set(keyRef(store,uid),saved);
      if(row.kind==='enroll')tx.update(staffRef(store,uid),{enrollUntil:0});
      tx.set(sessionRef(store,uid),{hash:hash(token),version:staff.version,authTime:actor.auth_time,
        expiresAt:now+ttl,confirmUntil:now+fresh});
      return true;
    });
    if(!valid)throw new ApiError(403,'staff-verification-failed');
    setCookie(c,cookieName,token,{secure:true,httpOnly:true,path:cookiePath,sameSite:'Strict',maxAge:ttl/1000});
    return c.json({active:true},200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/session/close',security:bearer,middleware,
    responses:responses(z.object({active:z.boolean()}),'End this staff session')}),async c=>{
    const store=db();
    await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      tx.delete(sessionRef(store,staff.id));
      audit(c,store,tx,staff,{action:'end-session',target:staff.id,reason:'manual-sign-out',outcome:'allowed'});
    });
    deleteCookie(c,cookieName,{path:cookiePath,secure:true});
    return c.json({active:false},200);
  });
}
