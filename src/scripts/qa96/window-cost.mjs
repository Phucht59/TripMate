import assert from 'node:assert/strict'
import {posts} from './posts.mjs'
import {client} from './client.mjs'
import {performance} from 'node:perf_hooks'

// Measure for the same 2,000 ms from navigation, including deferred requests.
// The clock is an observation window, never a wait to pass a UI assertion.
export default async function windowCost(lab){
 const user=await client(lab,0)
 await user('/v1/saved/place/da-lat',{enabled:true},'PUT')
 const feed=await posts(lab)
 const entries=[
  ['saved','/saved','.tm-library a[href="/places/da-lat"]'],
  ['inbox','/inbox','main a[href^="/inbox/"]'],
  ['feed','/community','.tm-feed [data-feed-id]']
 ]
 const rows=[]
 try{
  for(const width of [1536,390]){
   for(let i=0;i<3;i++){
    const p=await lab.open({width,height:width===390?844:699,mobile:width===390})
    try{
     await lab.login(p,0)
     await p.waitForLoadState('networkidle')
     for(const cycle of [0,1]){
      for(const [name,url,selector] of (i+cycle)%2?[...entries].reverse():entries){
       const status=lab.reset()
       const t0=performance.now()
       const end=new Promise(done=>setTimeout(()=>done({
        elapsed:Math.round(performance.now()-t0),api:status.api,body:status.bodyBytes,
        read:status.readUnits,write:status.writeUnits,externalBlocked:status.attemptedExternal,
        types:status.events.map(e=>e[0]+' '+e[1]+' '+e[2]).sort(),
       }),2000))
       await p.goto(url,{waitUntil:'commit'})
       const target=p.locator(selector)
       await (name==='inbox'?target.filter({hasText:'Nhóm Hội An cuối tuần'}):target).first().waitFor()
       const ready=Math.round(performance.now()-t0)
       const measurement=await end
       assert(ready<=measurement.elapsed,name+' unavailable in observation window')
       assert(!status.events.some(e=>e[0]==='browser'))
       rows.push({width,i,cycle,name,ready,...measurement})
       await lab.save('cost-window',rows)
      }
     }
    }finally{await p.context().close()}
   }
  }
 }finally{await feed.undo()}
 assert.equal(rows.length,36)
}
