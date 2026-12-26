import {createHash,randomUUID} from 'node:crypto';
import {z} from '@hono/zod-openapi';
import type {Firestore} from 'firebase-admin/firestore';
import {enabled,live} from './outbox.ts';
import {policy,standard} from './rank.ts';
import {algorithm} from './evidence.ts';

const cap=(max:number)=>z.number().int().min(0).max(max);
export const limits=z.object({
  images:cap(6),perMinute:cap(100),batch:cap(20).min(1),parallel:cap(2),
  bytesPerMinute:cap(100*1024*1024),inferencesPerDay:cap(2000),attempts:cap(4).min(1),
  paidDaily:z.literal(0),paidMonthly:z.literal(0),backfill:z.boolean(),
}).strict();
export const control=z.object({algorithm:z.literal(algorithm),ranking:policy,limits,
  season:z.object({topic:z.enum(['Ẩm thực','Biển đảo','Thiên nhiên','Cà phê','Văn hóa','Đi bộ']),
    until:z.number().int().positive()}).strict().nullable()}).strict();
export type Control=z.infer<typeof control>;
export const baseline=control.parse({algorithm,ranking:standard,season:null,limits:{
  images:5,perMinute:40,batch:12,parallel:1,bytesPerMinute:32*1024*1024,inferencesPerDay:240,
  attempts:3,paidDaily:0,paidMonthly:0,backfill:true}});
export const current=(db:Firestore)=>db.doc('discControl/current');
export const active=(raw?:FirebaseFirestore.DocumentData):Control=>
  process.env.TRIPMATE_DISC_POLICY==='off'?baseline:control.safeParse(raw?.value).data??baseline;
// The same account stays in the same bucket. Guests always receive the
// pre-trial policy. No account lists or additional tracking records are needed.
export function audience(raw:FirebaseFirestore.DocumentData|undefined,uid?:string):Control{
  if(process.env.TRIPMATE_DISC_POLICY==='off')return baseline;
  if(!raw?.trial)return active(raw);
  const previous=control.safeParse(raw.trial.previous).data??baseline;
  if(!uid || !Number.isInteger(raw.trial.percent) || raw.trial.percent<1 || raw.trial.percent>25)return previous;
  const bucket=createHash('sha256').update('discovery-study-v1:'+uid).digest().readUInt32BE(0)/4294967296;
  return bucket<raw.trial.percent/100?control.safeParse(raw.value).data??previous:previous;
}
export async function readControl(db:Firestore){
  if(!enabled())throw new Error('emulator only');
  const row=(await current(db).get()).data();
  return {config:active(row),revision:row?.revision??0};
}
export function effectiveLimits(limits:Control['limits']){
  // Server-side ceilings apply even when an operator submits a larger budget.
  return live()?{...limits,inferencesPerDay:Math.min(240,limits.inferencesPerDay),
    bytesPerMinute:Math.min(12000000,limits.bytesPerMinute),images:Math.min(5,limits.images),
    parallel:Math.min(1,limits.parallel),perMinute:Math.min(12,limits.perMinute)}:limits;
}
export function stage(used:number,ceiling:number){
  if(ceiling<=0 || used>=ceiling)return 'stop';
  if(used>=.9*ceiling)return 'reduce';
  return used>=.7*ceiling?'warn':'normal';
}
type Lease={token:string;until:number};
type Usage={contributors?:Record<string,number>;minute:number;day:number;bytes:number;jobs:number;images:number;leases:Lease[]};
const meter=(db:Firestore)=>db.doc('discControl/load');
// Reserve before any transfer or CPU inference. Unknown outcomes consume the
// reservation through the window. Monetary calls are not implemented.
export async function reserve(db:Firestore,request:{bytes:number;images:number;backfill?:boolean;owner?:string},now=Date.now()){
  if(!enabled())throw new Error('emulator only');
  if(!Number.isSafeInteger(request.bytes) || !Number.isSafeInteger(request.images) ||
    request.bytes<0 || request.images<0 || request.images>6)throw new Error('invalid reservation');
  return db.runTransaction(async tx=>{
    const [policyDoc,usage]=await tx.getAll(current(db),meter(db));
    const limits=active(policyDoc.data()).limits;
    const config=effectiveLimits(limits);
    const fair=process.env.TRIPMATE_DISC_FAIR==='on' && !live();
    const ceiling=fair?Math.min(240,config.inferencesPerDay):config.inferencesPerDay;
    const minute=Math.floor(now/60000),day=Math.floor(now/86400000);
    const prior=usage.data() as Usage|undefined;
    const bytes=prior?.minute===minute?prior.bytes:0;
    const jobs=prior?.minute===minute?prior.jobs:0;
    const images=prior?.day===day?prior.images:0;
    const leases=(prior?.leases??[]).filter(l=>l.until>now);
    const contributors=prior?.day===day?prior.contributors??{}:{};
    const key=fair && request.owner?createHash('sha256').update(day+'|'+request.owner).digest('hex').slice(0,24):undefined;
    const personalLimit=Math.max(1,Math.ceil(ceiling/10));
    const fairShare=!key || (contributors[key]??0)+request.images<=personalLimit;
    const pressure=stage(images,ceiling);
    if(jobs>=config.perMinute || (request.backfill && (!config.backfill || pressure==='stop' || pressure==='reduce')))
      return {admitted:false as const,pressure};
    const download=bytes+request.bytes<=config.bytesPerMinute;
    const cost=request.images;
    const infer=download && fairShare && cost>0 && cost<=config.images && leases.length<config.parallel &&
      pressure!=='stop' && images+cost<=ceiling && (pressure!=='reduce' || cost===1);
    const token=infer?randomUUID():null;
    if(token)leases.push({token,until:now+120000});
    const next:Usage={day,minute,bytes:bytes+(download?request.bytes:0),jobs:jobs+1,leases,images:images+(infer?cost:0)};
    if(infer && key)contributors[key]=(contributors[key]??0)+cost;
    if(Object.keys(contributors).length)next.contributors=contributors;
    tx.set(meter(db),next);
    return {admitted:true as const,download,infer,token,pressure:stage(next.images,ceiling)};
  });
}
export async function release(db:Firestore,token:string){
  if(!enabled())return;
  await db.runTransaction(async tx=>{
    const data=(await tx.get(meter(db))).data() as Usage|undefined;
    if(data?.leases.some(l=>l.token===token))tx.update(meter(db),{leases:data.leases.filter(l=>l.token!==token)});
  });
}
