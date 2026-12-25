// Forked Hono instance. Only the local emulator harness supplies requests.
import {setDefaultCACertificates,getCACertificates} from 'node:tls';
import {joinSupervisor} from './share.mjs';
import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {createAuthority} from '../../services/api/index.ts';
import {processJob} from '../../services/api/src/disc/worker.ts';
import {enabled} from '../../services/api/src/disc/outbox.ts';
import {installMeter} from '../m6-meter.mjs';
import {encoder} from './encoder.mjs';

assert(process.send && enabled());
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert.equal(new URL(process.env.TRIPMATE_MEDIA_SUPABASE_URL).hostname,'127.0.0.1');
const pem='-----BEGIN CERTIFICATE-----\n'+process.env.TRIPMATE_REVIEW_CERT.match(/.{1,64}/g).join('\n')+'\n-----END CERTIFICATE-----';
setDefaultCACertificates([...getCACertificates(),pem]);
const {db,projectId}=getFirebaseAdmin();
assert.equal(projectId,'demo-tripmate-foundation');
joinSupervisor();
const app=createAuthority(),metrics=[],model=encoder(metrics);
const meter=installMeter();
async function run({job,requests}){
  if(job){
    const result=await processJob(db,job,{model});
    return {result,calls:metrics.length};
  }
  const calls=metrics.length,start=process.cpuUsage(),sdk=meter.start();
  try{
    const pages=await Promise.all(requests.map(async({url,headers,body,method})=>{
      assert(url.startsWith('/v1/'));
      const t=performance.now();
      const response=await app.request(url,{headers:{...headers,...body?{'content-type':'application/json'}:{}},
        method:method??(body?'POST':'GET'),body:body?JSON.stringify(body):undefined});
      const text=await response.text();
      return {status:response.status,data:JSON.parse(text),ms:performance.now()-t,bytes:Buffer.byteLength(text)};
    }));
    const cpu=process.cpuUsage(start);
    return {pages,sdk,calls:metrics.length-calls,cpuMs:(cpu.user+cpu.system)/1000,rss:process.memoryUsage().rss};
  }finally{meter.end()}
}
process.on('disconnect',async()=>{await model.close();meter.close();await db.terminate();process.exit(0)});
process.on('message',async msg=>{
  if(!msg.run)return;
  try{process.send({result:await run(msg.run)})}
  catch(e){process.send({error:e.name+' '+e.message.slice(0,100)})}
});
process.send({ready:true});
