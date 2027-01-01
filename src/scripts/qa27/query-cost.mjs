// B07. This test never adds a catalog item or intercepts a data response.
// Pair signed-in sessions and time actual input events inside the browser.
import assert from 'node:assert/strict'
import {lstatSync,readFileSync,unlinkSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {client} from '../qa96/client.mjs'
import {previous,trace,monitor,mount,ref} from './steady.mjs'

const hue=['vn-bun-bo-o-chi','vn-bun-bo-quan-cam','vn-di-gai-bun-bo-hue']
const dalat=['vn-ca-phe-tung','vn-thanh-thuy','vn-thuy-ta','vn-100-roofs-cafe']
// Alternate sets. The first correct link must not be left over from a
// previous request. Measure repeat use in the same context independently.
const terms=[
 ['Bún bò Huế',hue],
 ['coffee in da lat under 50k',dalat],
 ['Bún bò Huế dưới 50k',hue],
 ['cà phê Đà Lạt dưới 100k',dalat],
 ['bún bò huế tối đa 50k',hue],
 ['ca phe da la',dalat]
]

async function sample(lab,p,log,net,row,expected){
 const q=p.getByRole('searchbox')
 await q.focus()
 await net.settle(performance.now(),0)
 const stats=lab.reset()
 const before=net.channels()
 await q.evaluate((input,{expected,term})=>{
  const ids=()=>Array.from(document.querySelectorAll('main a[href^="/places/"]'))
   .filter(a=>a.getBoundingClientRect().height>0)
   .map(a=>a.pathname.split('/').at(-1))
  const state=window.__b07={start:null,first:null,done:false,pre:ids().filter(id=>expected.includes(id))}
  input.addEventListener('input',function measure(){
   if(input.value!==term)return
   input.removeEventListener('input',measure)
   state.start=performance.now()
   let previous=false
   const check=()=>{
    if(state.done)return
    const found=ids().some(id=>expected.includes(id))
    if(previous&&found){state.first=Math.round(performance.now()-state.start);return}
    previous=found
    requestAnimationFrame(check)
   }
   requestAnimationFrame(check)
  })
 },{expected,term:row.term})
 const start=performance.now()
 log.start({start,requests:row.requests})
 try{
  await q.fill(row.term)
  await q.press('Enter')
  await net.settle(start,600)
  const observed=await p.evaluate(()=>{
   const s=window.__b07
   s.done=true
   const links=Array.from(document.querySelectorAll('main a[href^="/places/"]'))
    .filter(a=>a.getBoundingClientRect().height>0)
   return {
    inputSeen:s.start!==null,alreadyVisible:s.pre,firstMs:s.pre.length?null:s.first,
    urls:[...new Set(links.map(a=>a.pathname.split('/').at(-1)))],
    budgets:Array.from(document.querySelectorAll('.tm-venue-price'),e=>e.dataset.budget)
   }
  })
  const found=observed.urls.filter(id=>expected.includes(id))
  Object.assign(row,observed,{
   readUnits:stats.readUnits,writeUnits:stats.writeUnits,api:stats.api,bytes:stats.bodyBytes,
   channels:net.channels()-before,externalBlocked:stats.attemptedExternal,
   browserErrors:stats.events.filter(e=>e[0]==='browser').length,
   found:found.length,expected:expected.length,top:expected.includes(observed.urls[0]),
   falseEmpty:found.length===0,complete:found.length===expected.length,
  })
  assert.equal(row.api,row.requests.length)
  assert(row.requests.every(r=>r.status>=200&&r.status<400))
  assert(row.inputSeen&&!row.browserErrors&&!row.externalBlocked)
  for(const key of ['readUnits','writeUnits']){
   assert.equal(row[key],row.requests.reduce((sum,r)=>sum+r[key],0),key)
  }
 }finally{log.stop()}
}

export default async function queryCost(lab){
 const env=process.env
 assert.equal(env.TRIPMATE_RUN_KIND,'canonical-ephemeral')
 assert.equal(env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 assert.equal(env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829')
 assert.equal(lab.baseURL,'https://127.0.0.1:4173')
 assert(!env.VERCEL&&!env.GOOGLE_APPLICATION_CREDENTIALS&&!env.FIREBASE_SERVICE_ACCOUNT_JSON&&!env.FIREBASE_SERVICE_ACCOUNT_BASE64)
 const result={ref,run:lab.run,start:new Date(),samples:[],terms}
 const save=()=>lab.save('query-cost',result)
 const links=[]
 let log
 try{
  const builds={current:{dist:resolve('.local/qa96/dist')},base:await previous(lab,result,links)}
  result.indexHashes=Object.fromEntries(Object.entries(builds).map(([version,b])=>[version,lab.hash(readFileSync(join(b.dist,'index.html')))]))
  const account=await client(lab,0)
  assert.equal((await account('/v1/account/community')).enabled,false)
  log=trace(lab)
  for(const [width,height] of [[390,844],[1536,699]]){
   for(let session=0;session<3;session++){
    const order=Object.keys(builds)
    if((session+(width===390?1:0))%2)order.reverse()
    for(const version of order){
     log.use(builds[version])
     const p=await lab.open({width,height,mobile:width===390})
     try{
      await mount(lab,p,builds[version].dist)
      const net=monitor(p,lab,log)
      await lab.login(p,0)
      await p.goto('/explore')
      await p.getByRole('searchbox').waitFor()
      await net.settle(performance.now(),0)
      for(const cycle of [0,1]){
       for(const [term,expected] of terms){
        const row={version,width,height,session,cycle,term,requests:[]}
        result.samples.push(row)
        await sample(lab,p,log,net,row,expected)
        await save()
       }
      }
     }catch(error){
      await lab.shot(p,'query-cost-fail-'+width+'-'+version)
      throw error
     }finally{await p.context().close()}
    }
   }
  }
  assert.equal(result.samples.length,2*2*3*2*terms.length)
  const current=result.samples.filter(r=>r.version==='current')
  assert(current.every(r=>r.complete),'Missing target venue in new build')
  assert(current.every(r=>r.alreadyVisible.length||Number.isFinite(r.firstMs)),'Missing frame timing')
  result.complete=true
 }finally{
  log?.restore()
  for(const path of links.reverse()){
   assert(lstatSync(path).isSymbolicLink())
   unlinkSync(path)
  }
  result.end=new Date()
  await save()
 }
}
