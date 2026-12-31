import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'

// Compare legacy and annotated requests using fresh copies of the same synthetic input.
// Never remove a document from the source trip, and only address the demo emulator.
export async function testRestore(lab,owner,input,source){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 const uid=(await lab.auth.getUserByEmail(lab.f.accounts[0])).uid
 const output=[]
 const ids=new Set([source])
 for(let round=0;round<3;round++){
  for(const annotated of round%2?[true,false]:[false,true]){
   const payload=structuredClone(input)
   payload.operationId=lab.hash(lab.run+'test-restore'+round+annotated).slice(0,20)
   if(!annotated)delete payload.postPlaces.privateNotes
   const beat=lab.reset()
   const start=performance.now()
   const {id}=await owner('/v1/trips',payload)
   const ms=performance.now()-start
   const {readUnits,writeUnits}=beat
   assert(!ids.has(id))
   ids.add(id)
   const root=lab.db.collection('beta2Trips').doc(id)
   assert.equal((await root.get()).get('ownerUid'),uid)
   const file=root.collection('private').doc(uid)
   const check=()=>owner('/v1/trips/'+id+'/private')
   const pre=performance.now()
   const state=await check()
   const readMs=performance.now()-pre
   const {id:replayed}=await owner('/v1/trips',payload)
   assert.equal(replayed,id)
   const snapshot=await file.get()
   assert.equal(snapshot.exists,annotated)
   const result={round,annotated,ms,readMs,readUnits,writeUnits,bytes:0}
   if(annotated){
    assert.equal(Object.keys(state.stopNotes).length,2)
    const saved=JSON.stringify(snapshot.data())
    const backup=JSON.parse(saved)
    assert.deepEqual(snapshot.data(),backup)
    assert.equal(backup.ownerUid,uid)
    result.bytes=Buffer.byteLength(saved)
    const plan=root.collection('plans').doc('current')
    const old=(await plan.get()).data()
    await file.delete({lastUpdateTime:snapshot.updateTime})
    assert.deepEqual((await check()).stopNotes,{})
    await file.create(backup)
    assert.deepEqual((await check()).stopNotes,state.stopNotes)
    assert.deepEqual((await plan.get()).data(),old)
    assert.deepEqual((await file.get()).data(),backup)
    result.restored=true
   }else assert.deepEqual(state.stopNotes,{})
   output.push(result)
   await lab.save('backup',output)
  }
 }
}
