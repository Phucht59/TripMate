import assert from 'node:assert/strict'
import {example} from '../qa96/guides.mjs'
import {client} from '../qa96/client.mjs'
import {btn,textBox} from '../qa96/finance.mjs'

export default async function order(lab){
 const api=await client(lab,0)
 const rows={server:[],ui:[]}
 const day=example.itinerary[0]
 for(const [i,times] of [['19:00','08:00','08:00'],['08:00','08:00','19:00'],['19:00',null,'08:00']].entries()){
  const op=lab.hash('invalid'+i+lab.run).slice(0,20)
  const input={...example,operationId:op,visibility:'members',itinerary:[{...day,stops:day.stops.map((s,j)=>({...s,time:times[j]}))}]}
  let status
  try{
   const value=await api('/v1/guides',input)
   status=200
   const doc=await api('/v1/guides/'+value.id)
   assert.deepEqual(doc.itinerary[0].stops.map(s=>s.time),times)
  }catch(e){
   if(!String(e.message).includes('POST /v1/guides 422 invalid-request'))throw e
   status=422
  }
  rows.server.push({times,status})
 }
 await lab.save('guide-order',rows)
 for(const [width,height] of [[320,700],[1536,699]]){
  const p=await lab.open({width,height,mobile:width<1024})
  const state={width}
  rows.ui.push(state)
  try{
   await lab.login(p,0)
   await p.goto('/guides/new')
   await textBox(p,'Tên cẩm nang').fill('Ba điểm bên vịnh')
   await p.locator('[name=destination]').fill('Hạ Long')
   const times=['19:00','08:00','08:00']
   const time=i=>p.getByLabel('Giờ ghé điểm '+(i+1))
   for(const [i,t] of times.entries()){
    if(i)await btn(p,'Thêm điểm dừng').click()
    await textBox(p,'Điểm dừng '+(i+1)).fill(day.stops[i].title)
    await time(i).fill(t)
   }
   const publish=btn(p,'Xuất bản cẩm nang')
   const sort=btn(p,'Xếp lại theo giờ')
   state.invalid={enabled:await publish.isEnabled(),sort:await sort.isVisible(),preview:await btn(p,'Xem trước').isEnabled()}
   await publish.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
   await lab.shot(p,'order-'+width)
   await p.reload()
   await textBox(p,'Tên cẩm nang').waitFor()
   state.draft=await Promise.all(times.map((_,i)=>time(i).inputValue()))
   if(await sort.isVisible()){
    await sort.click()
    state.sorted=await Promise.all(times.map((_,i)=>time(i).inputValue()))
    state.duplicateBlocked=await publish.isDisabled()
    const parallel=p.getByRole('checkbox',{name:/song song/i})
    await parallel.check()
    state.explicit=await publish.isEnabled()
    await lab.shot(p,'parallel-'+width)
    await time(1).fill('09:00')
    state.resolved=await publish.isEnabled()
    await time(1).fill('08:00')
    state.requiresReview=await publish.isDisabled()
    await parallel.check()
    const response=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/v1/guides'))
    await publish.click()
    const receipt=await response
    state.status=receipt.status()
    const read=await api('/v1/guides/'+(await receipt.json()).id)
    state.day=read.itinerary[0]
   }
   await lab.save('guide-order',rows)
  }catch(e){await lab.shot(p,'guide-fail-'+width);await lab.save('guide-order',rows);throw e}
  finally{await p.context().close()}
 }
 assert(rows.server.every(r=>r.status===422))
 for(const r of rows.ui){
  assert.deepEqual(r.draft,['19:00','08:00','08:00'])
  assert(!r.invalid.enabled&&r.invalid.sort)
  assert.deepEqual(r.sorted,['08:00','08:00','19:00'])
  assert(r.duplicateBlocked&&r.explicit&&r.resolved&&r.requiresReview)
  assert.equal(r.status,200)
  assert.deepEqual(r.day.parallelTimes,['08:00'])
 }
}
