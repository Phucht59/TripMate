// Additional E39/E41 integration checks. Only the isolated authority's
// visit clock changes. Expected instants and routes are literal oracles.
import assert from 'node:assert/strict'
import {generate} from '../qa96/fixture.mjs'
import {client} from '../qa96/client.mjs'
import {create,send} from './e41.mjs'

const instant=s=>'2027-01-01T'+s+'+07:00'
const shape=rows=>rows.map(({id,title,time,date,placeId,timeLocked,visit,arrival})=>
 [id,title,time,date,placeId,!!timeLocked,visit,arrival])
const old=['08:00','10:30','19:00','21:00']
const delay=(t,minutes,strategy,times)=>({
 action:'delay-day',operationId:t.edit('delay').operationId,baseRevision:1,
 intent:{first:t.ids[2],minutes,strategy,travel:[0,0,15]},
 expected:t.ids.map((id,i)=>({id,time:times[i]})),
})
async function previousDay(lab,name,time){
 const day='2027-01-02'
 const names=['Thủy Tạ','Hồ Xuân Hương','Cà phê chiều','Hồ buổi tối']
 const rows=['vn-thuy-ta','da-lat','vn-ca-phe-tung','da-lat'].map((placeId,i)=>({
  id:lab.hash('next-day-'+name+i).slice(0,20),title:names[i],date:day,time:i?old[i]:time,
  dayIndex:null,placeId,visit:{minutes:60},sharedNote:'',
 }))
 const t=await generate(lab,'time-'+name,{start:'2027-01-01',trip:{endDate:day},
  first:{time:'23:45',title:'Ghé hồ đêm',visit:{minutes:60}},second:rows[0],extra:rows.slice(1)})
 const order=[0,2,1,3].map(i=>rows[i].id)
 const body={action:'reorder-day',operationId:lab.hash(name).slice(0,20),baseRevision:1,
  stopIds:order,times:[time,...old.slice(1)],travelMinutes:[3,2,0]}
 return {t,body}
}

export default async function timeEdges(lab){
 const read=await client(lab,0)
 const results=[]
 async function measure(name,note,make){
  const r={name,note}
  results.push(r)
  try{
   const {t,body,at,status,times,actor=0,undo}=await make()
   r.at=at
   lab.visitTime(instant(at))
   const before=await t.read(),path='/v1/trips/'+t.id
   r.before=shape(before.activities)
   r.proposal=body
   const start=performance.now()
   r.response=await send(lab,actor,path+'/apply',body)
   r.ms=Math.round(performance.now()-start)
   const after=await t.read()
   const visible=await read(path)
   r.after=shape(after.activities)
   r.revision=after.revision
   assert.equal(r.response.status,status)
   assert.equal(visible.trip.revision,after.revision)
   assert.deepEqual(shape(visible.activities),r.after)
   if(status!==200)assert.deepEqual(after,before)
   else{
    assert.equal(after.revision,before.revision+1)
    assert.deepEqual(after.activities.map(s=>s.time),times)
    const newOrder=body.stopIds??before.activities.map(s=>s.id)
    const prior=before.activities.filter(s=>!newOrder.includes(s.id))
    assert.deepEqual(after.activities.map(s=>s.id),[...prior.map(s=>s.id),...newOrder])
    for(const s of after.activities){
     const original=before.activities.find(o=>o.id===s.id)
     assert.deepEqual([s.placeId,s.title,s.date,s.visit],[original.placeId,original.title,original.date,original.visit])
    }
    if(undo){
     r.undo=await send(lab,0,path+'/apply',{action:'undo-order',baseRevision:after.revision,
      operationId:lab.hash('undo-'+name).slice(0,20)})
     assert.equal(r.undo.status,200)
     const restored=await t.read()
     assert.deepEqual(shape(restored.activities),r.before)
     assert.equal(restored.revision,3)
    }
   }
   r.ok=true
  }catch(e){r.error=String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,700)}
  finally{lab.visitTime(null);await lab.save('time-edges',results)}
 }
 for(const [name,at,status] of [
  ['source-before','10:29:59.999',200],['source-begins','10:30:00.000',409],
  ['target-before','14:59:59.999',200],['target-begins','15:00:00.000',409],
 ]){
  await measure(name,'E41 · original and proposed start instants are inclusive boundaries',async()=>{
   const t=await create(lab,'time-'+name)
   const body=t.edit('apply')
   if(name.startsWith('target'))Object.assign(body,{stopIds:t.ids,times:['08:00','10:30','15:00','21:00']})
   else body.previewAt=Date.parse(instant('10:29:59.000'))
   return {t,body,at,status,times:body.times,undo:status===200}
  })
 }
 for(const [name,time,status] of [['prior-overlap','00:44',422],['prior-exact-end','00:45',200]]){
  await measure(name,'E41 · previous day 23:45 + 60 minutes must remain intact',async()=>{
   const {t,body}=await previousDay(lab,name,time)
   return {t,body,at:'14:59:00',status,times:['23:45',...body.times],undo:status===200}
  })
 }
 await measure('downgrade','E41 · editor is now a viewer before apply',async()=>{
  const t=await create(lab,'time-downgrade')
  const ref=t.root.collection('grants').doc(t.users[1])
  await ref.update({role:'EDITOR'})
  const api=await client(lab,1)
  assert.equal((await api(t.path)).role,'EDITOR')
  const body=t.edit('before-role-change')
  await ref.update({role:'VIEWER',epoch:1})
  return {t,body,actor:1,at:'07:15:00',status:403}
 })
 // A deliberate delay of an unconfirmed ongoing stop is distinct from
 // automatic optimization. The stop is no longer movable at its end.
 for(const [name,at,minutes,strategy,status,coffee,lake] of [
  ['absorb','14:59:00',45,'absorb',200,'19:45','21:00'],
  ['shift','14:59:00',45,'shift',200,'19:45','21:45'],
  ['one-minute','14:59:00',1,'shift',200,'19:01','21:01'],
  ['active','19:30:00',45,'absorb',200,'19:45','21:00'],
  ['ended','20:00:00',45,'absorb',422,'19:45','21:00'],
  ['overnight','14:59:00',240,'shift',422,'23:00','01:00'],
  ['maximum','14:59:00',720,'shift',422,'07:00','09:00'],
 ]){
  await measure(name,'E39 · deliberate delay, end boundary and no silent midnight wrap',async()=>{
   const t=await create(lab,'time-'+name)
   const times=['08:00','10:30',coffee,lake]
   return {t,body:delay(t,minutes,strategy,times),at,status,times,undo:status===200}
  })
 }
 assert.deepEqual(results.filter(r=>!r.ok).map(r=>r.name),[])
}
