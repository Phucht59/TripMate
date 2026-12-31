import assert from 'node:assert/strict'
import {posts} from './posts.mjs'
import {baseline} from './grid.mjs'
import {client} from './client.mjs'
import {generate} from './fixture.mjs'
import {cost} from './money-cost.mjs'
import {btn,current} from './finance.mjs'

// Measure the first stable rendered affordance inside the browser. Count
// API calls independently up to that boundary. Payloads are not invoices.
async function panel(lab,p,[name,url,selector,includes=''],width,cycle){
 const imageBodies=[]
 const onResponse=res=>{
  if(res.request().resourceType()==='image'&&res.ok())
   imageBodies.push(res.body().then(b=>b.length,()=>null))
 }
 p.on('response',onResponse)
 lab.reset()
 try{
  await p.goto(url,{waitUntil:'commit'})
  await p.waitForFunction(({selector,includes})=>{
   if(window.hit!=null)return true
   const el=[...document.querySelectorAll(selector)].find(e=>e.getBoundingClientRect().height>0&&e.innerText.includes(includes))
   if(!el){window.readyAt=null;return false}
   if(!window.readyAt){window.readyAt=performance.now();return false}
   window.hit=Math.round(performance.now())
   return true
  },{selector,includes})
  const data=lab.stats()
  const counters={api:data.api,readUnits:data.readUnits,writeUnits:data.writeUnits,
   externalBlocked:data.attemptedExternal,apiBodyBytes:data.bodyBytes}
  const bytes=await Promise.all(imageBodies)
  const ms=await p.evaluate(()=>window.hit)
  assert(ms>0)
  return {name,width,cycle,ms,...counters,
   imageBodyBytes:bytes.reduce((sum,n)=>sum+(n??0),0),failedSizes:bytes.filter(v=>v==null).length}
 }finally{p.off('response',onResponse)}
}
export default async function benchmark(lab){
 const control=!!process.env.QA96_CONTROL
 const owner=await client(lab,0)
 const t=await generate(lab,'benchmark')
 await owner('/v1/saved/place/da-lat',{enabled:true},'PUT')
 await baseline(lab,[390,1536])
 const seed=await posts(lab)
 const samples=[]
 const view=[
  ['feed','/community','.tm-feed [data-feed-id]'],
  ['explore','/explore','.tm-moment a'],
  ['saved','/saved','.tm-library a[href="/places/da-lat"]'],
  ['inbox','/inbox','main a[href^="/inbox/"]','Nhóm Hội An cuối tuần'],
  // The original Q19 heading was "Phú Quốc cho gia đình" (R0/Q19-390.png).
  // Its specific successor only exists after the fix. Time the same card ID.
  ['idea','/places/bai-sao?note=gia-dinh','.tm-note-detail',control?'Phú Quốc cho gia đình':'VinWonders'],
  ['planner',t.url,'main','Cà phê Tùng'],
  ['today','/today','.tm-today-header summary'],
 ]
 try{
  for(const [width,height] of [[390,844],[1536,699]]){
   for(let session=0;session<3;session++){
    const p=await lab.open({width,height,mobile:width===390})
    try{
     await lab.login(p,0)
     for(let cycle=0;cycle<2;cycle++){
      const list=(cycle+session)%2?[...view].reverse():view
      for(const task of list){
       console.log('measure',width,session,cycle,task[0])
       const row=await panel(lab,p,task,width,cycle)
       samples.push({...row,session})
       await lab.save('benchmark',{control,samples})
      }
     }
    }finally{await p.context().close()}
   }
  }
  assert.equal(samples.length,84)
 }finally{await seed.undo()}
 await cost(lab,async()=>{
  const p=await lab.open({width:390,height:844,mobile:true})
  await current(p,lab)
  await btn(p,'Đóng').click()
  await p.getByRole('dialog').waitFor({state:'hidden'})
  return p
 },'expenses',!control)
}
