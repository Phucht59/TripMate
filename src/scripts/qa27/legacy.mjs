import assert from 'node:assert/strict'
import {client} from '../qa96/client.mjs'
import {btn,textBox} from '../qa96/finance.mjs'
import {example} from '../qa96/guides.mjs'
import {settle} from '../qa96/layers.mjs'
import {guideReceiptInput} from '../../packages/api-contract/social.ts'
import {digest} from '../../services/api/src/digest.ts'

export default async function run(lab){
 const owner=await client(lab,0),peer=await client(lab,1)
 const phase=lab.hash('two days '+lab.run).slice(0,20)
 const day=example.itinerary[0]
 const input={...example,visibility:'members',operationId:phase,itinerary:[['23:45','23:50',null],['00:05','02:50','08:00']].map((v,i)=>({
  ...day,label:'Ngày '+(i+1),stops:day.stops.map((s,j)=>({...s,time:v[j]}))
 }))}
 const receipt=await owner('/v1/guides',input)
 const read=await owner('/v1/guides/'+receipt.id)
 const overnight=read.itinerary.map(d=>d.stops.map(s=>s.time))
 assert.deepEqual(overnight,[['23:45','23:50',null],['00:05','02:50','08:00']])
 const rows={overnight,tests:[]}
 const save=()=>lab.save('legacy',rows)
 await save()
 for(const [width,committed] of [[390,false],[1536,true],[320,true],[768,false]]){
  const p=await lab.open({width,height:width===390?844:width===768?1024:699,mobile:width<900})
  const r={width,committed,requests:0}
  rows.tests.push(r)
  try{
   await lab.login(p,0)
   await p.goto('/guides/new')
   const title=textBox(p,'Tên cẩm nang')
   await title.fill('Đi xa hai ngày')
   const key='tripmate.tab.guide.v1'
   const op=lab.hash('legacy'+width+lab.run).slice(0,20)
   // Restore the previous release's draft format after a lost response.
   // Seed a real actor-owned receipt in one half of the cases.
   const prior=guideReceiptInput.parse({
    title:'Đi xa hai ngày',destination:'Hạ Long',summary:'',tips:'',visibility:'members',operationId:op,
    itinerary:[{label:'Ngày 1',placeIds:[],stops:[{title:'Bến tàu',time:'19:00',placeId:null},{title:'Cửa vịnh',time:'08:00',placeId:null}]}],
   })
   const previous=committed?await owner('/v1/guides',{...prior,itinerary:[{...prior.itinerary[0],stops:[...prior.itinerary[0].stops].reverse()}]}):null
   if(previous){
    assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
    const ref=lab.db.doc('beta2Guides/'+previous.id)
    const uid=(await ref.get()).get('ownerUid')
    const batch=lab.db.batch()
    for(const target of [ref,ref.collection('versions').doc('1')])batch.update(target,{itinerary:prior.itinerary})
    batch.update(lab.db.doc('beta2Accounts/'+uid+'/receipts/guide-'+op),{digest:digest(prior)})
    await batch.commit()
   }
   await p.evaluate(({key,op})=>{
    const row=JSON.parse(sessionStorage.getItem(key))
    row.uncertain=true
    row.draft.operationId=op
    row.draft.destination='Hạ Long'
    row.draft.days[0].stops=['19:00','08:00'].map((time,i)=>({key:crypto.randomUUID(),time,title:['Bến tàu','Cửa vịnh'][i],placeId:null}))
    sessionStorage.setItem(key,JSON.stringify(row))
   },{key,op})
   p.on('request',req=>{if(req.method()==='POST'&&new URL(req.url()).pathname==='/v1/guides')r.requests++})
   await p.reload()
   await title.waitFor()
   assert.equal(await title.inputValue(),'Đi xa hai ngày')
   const status=btn(p,'Kiểm tra lần đăng trước')
   const retry=btn(p,'Thử xuất bản lại')
   await settle(p)
   const sort=btn(p,'Xếp lại theo giờ')
   r.initial={locked:await title.isDisabled(),status:await status.isVisible(),retry:await retry.isVisible()}
   await lab.shot(p,'legacy-'+width)
   if(!r.initial.status){
    if(r.initial.retry)await retry.click()
    await settle(p)
    r.stuck=await title.isDisabled()&&await sort.isDisabled()&&r.requests===0
    continue
   }
   const endpoint='/v1/guides/status'
   assert.equal(await peer(endpoint,prior),null)
   if(previous)await owner(endpoint,{...prior,title:'Khác nội dung'},'POST',409)
   await owner('/v1/guides',prior,'POST',422)
   await p.route('**'+endpoint,route=>route.abort(),{times:1})
   await status.click()
   await p.locator('[role=alert]').first().waitFor()
   assert(await title.isDisabled())
   await status.click()
   if(previous){
    await p.waitForURL('**/guides/'+previous.id)
    r.recovered=await p.evaluate(key=>!sessionStorage.getItem(key),key)
    assert.equal((await owner('/v1/guides/'+previous.id)).version,1)
    assert.equal(r.requests,0)
   }else{
    await sort.click()
    assert.equal(await title.inputValue(),'Đi xa hai ngày')
    const ok=p.waitForResponse(res=>res.request().method()==='POST'&&new URL(res.url()).pathname==='/v1/guides')
    await btn(p,'Xuất bản cẩm nang').click()
    const response=await ok
    assert.equal(response.status(),200)
    const {id}=await response.json()
    assert.equal(response.request().postDataJSON().operationId,op)
    assert.equal(r.requests,1)
    const published=await owner('/v1/guides/'+id)
    assert.deepEqual(published.itinerary[0].stops.map(s=>s.time),['08:00','19:00'])
    r.recovered=true
   }
  }finally{await save();await p.context().close()}
 }
 assert(rows.tests.every(r=>r.recovered))
}
