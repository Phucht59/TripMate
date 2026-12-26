import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {baseline,current,reserve} from '../../services/api/src/disc/limits.ts';
import {encoder} from '../disc/encoder.mjs';
import {budget} from '../disc/budget-v2.mjs';
const time=Date.UTC(2027,0,12);
const meter=db=>db.doc('discControl/load');
if(process.argv.includes('--fresh-quota-worker')){
 assert.ok(usesFirebaseEmulators());assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
 const {db}=getFirebaseAdmin();
 const slot=await reserve(db,{owner:'worker-check',images:1,bytes:12},time);
 process.stdout.write(slot.infer?'reserved':'denied');await db.terminate();
}
export async function run(ctx){
 assert.ok(usesFirebaseEmulators());const {db}=getFirebaseAdmin();
 const metrics=[],model=encoder(metrics),report={};
 try{
  await budget({...ctx,db,report,model});
  await ctx.record({id:'DISC-2 B',quota:report.quota,metrics,attempts:Object.fromEntries(Object.entries(report.selection).map(([name,r])=>[name,r.attempted??r.result]))});
 }finally{await model.close()}
 const config=async n=>current(db).set({revision:2,value:{...baseline,limits:{...baseline.limits,inferencesPerDay:n}}});
 await config(240);
 await meter(db).set({images:239,day:Math.floor(time/86400000),minute:Math.floor(time/60000),bytes:0,jobs:0,leases:[]});
 const worker=async()=> (await promisify(execFile)(process.execPath,['--experimental-strip-types','scripts/tm94/quota.mjs','--fresh-quota-worker'],{windowsHide:true,timeout:28000})).stdout.trim();
 const race=(await Promise.all([worker(),worker()])).sort();
 assert.deepEqual(race,['denied','reserved']);
 assert.equal((await meter(db).get()).get('images'),240);
 await meter(db).update({leases:[]});
 const fresh=await worker();assert.equal(fresh,'denied');
 await config(0);const empty=await reserve(db,{owner:'sample',images:1,bytes:1},time+86400000);
 assert.equal(empty.infer,false);assert.equal(empty.pressure,'stop');
 await ctx.record({id:'DISC-2 restart',separateProcesses:2,race,fresh,ceiling:240,zero:empty.infer});
}
