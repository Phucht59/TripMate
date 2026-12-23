import assert from 'node:assert/strict';
import {mutation,privateTrip} from '../packages/api-contract/journey.ts';
import {writePlan} from '../services/api/src/trip-write.ts';
import {mkdir,writeFile} from 'node:fs/promises';

const limits={document:1048576,field:1048487};
const before=process.argv.includes('--before');
// No database access. The guard is enabled only with the local demo flags.
Object.assign(process.env,{GCLOUD_PROJECT:'demo-tripmate-foundation',
  FIRESTORE_EMULATOR_HOST:'127.0.0.1:19830',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:19829',
  TRIPMATE_DOCUMENT_LIMITS:before?'off':'on'});
const rows=[];
const summary={id:'demo-trip',title:'Hội An',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',
  startDate:null,endDate:null,state:'OPEN',revision:251};
const root={path:'beta2Trips/demo-trip',collection:name=>({doc:id=>({path:'beta2Trips/demo-trip/'+name+'/'+id})})};
for(const [lang,c] of [['ascii','a'],['vi','ộ']]){
  const note=c.repeat(2000);
  const personal={reminders:[],visited:[],stopNotes:{}};
  const list=Array.from({length:250},(_,i)=>{
    const op=mutation.parse({operationId:'synthetic'+String(i).padStart(11,'0'),action:'save-stop',
      stopId:'stop'+i,baseRevision:i+1,fields:{title:'Đi bộ '+i,date:null,dayIndex:1,time:null,placeId:null,sharedNote:note},
      privateNote:note});
    personal.stopNotes[op.stopId]=op.privateNote;
    return {id:op.stopId,...op.fields};
  });
  const state=privateTrip.parse(personal);
  const noteBytes=Object.values(state.stopNotes).reduce((n,v)=>n+Buffer.byteLength(v),0);
  const writes=[];
  let code=null;
  try{
    writePlan(root,{set(ref,data){writes.push({path:ref.path,jsonBytes:Buffer.byteLength(JSON.stringify(data))})}},summary,list);
  }catch(e){if(!e.code)throw e;code=e.code;}
  const rejected=!before&&lang==='vi';
  assert.equal(writes.length,rejected?0:2);
  assert.equal(code,rejected?'plan-size-limit':null);
  const {checkTripSize}=await import('../services/api/src/trip-size.ts');
  let privateCode=null;
  try{checkTripSize(root.path+'/private/demo',{ownerUid:'demo',...state},'private');}
  catch(e){if(!e.code)throw e;privateCode=e.code;}
  assert.equal(privateCode,rejected?'private-size-limit':null);
  rows.push({lang,privateCode,entries:list.length,charsPerNote:note.length,noteBytes,overField:noteBytes>limits.field,code,writes});
}
console.log(JSON.stringify({limits,rows},null,2));
await mkdir('.local/m5-size',{recursive:true});
await writeFile('.local/m5-size/'+(before?'before':'after')+'.json',JSON.stringify({limits,rows},null,2)+'\n');
