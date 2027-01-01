import assert from 'node:assert/strict'
import {monitorEventLoopDelay} from 'node:perf_hooks'
import {client} from '../qa96/client.mjs'
const locations=['da-lat','ha-long','vn-ca-phe-tung','vn-thuy-ta','hoi-an','vn-tam-coc']
const route='/v1/saved/markers',items=locations.map(id=>({id,kind:'place'}))
const pct=(values,q)=>[...values].sort((a,b)=>a-b)[Math.ceil(q*values.length)-1]
const pair=values=>({min:Math.min(...values),p50:pct(values,.5),p95:pct(values,.95),max:Math.max(...values)})
export default async function run(lab){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 const actors=await Promise.all([7,8,9].map(i=>client(lab,i)))
 const report={stages:[],errors:0,stop:'1 error, 2.5s per action, 90s total or 1 GiB heap',scope:'local app.request + real emulator only'}
 const loop=monitorEventLoopDelay({resolution:10})
 const start=performance.now()
 const path='/v1/saved/place/'
 const clean=async()=>Promise.all(actors.map((api,i)=>api(path+locations[i],{enabled:false},'PUT')))
 for(const api of actors)assert(!(await api(route,{items})).values.some(Boolean),'use fresh accounts')
 loop.enable()
 try{
  for(const concurrency of [1,3,1]){
   const samples={write:[],check:[],search:[]}
   let planned=0,completed=0,highWater=0
   const active=actors.slice(0,concurrency)
   const cpu=process.cpuUsage()
   const before=process.memoryUsage()
   loop.reset()
   lab.reset()
   for(let round=0;round<8;round++){
    const enabled=round%2===0
    for(const stage of Object.keys(samples)){
     const jobs=active.map(async(api,i)=>{
      planned++
      highWater=Math.max(highWater,planned-completed)
      const t=performance.now()
      try{
       if(stage==='write')assert((await api(path+locations[i],{enabled},'PUT')).ok)
       else if(stage==='check'){
        const {values}=await api(route,{items})
        assert.deepEqual(values,locations.map((_,j)=>enabled&&i===j),'cross-user marker')
       }else{
        const response=await api('/v1/discovery?session=qa27_pressure_'+i+'&limit=12')
        assert.equal(new Set(response.items.map(v=>v.kind+v.id)).size,12)
       }
       const ms=performance.now()-t
       samples[stage].push(ms)
       assert(ms<2500)
      }finally{completed++}
     })
     const all=await Promise.allSettled(jobs)
     const errors=all.filter(j=>j.status==='rejected')
     report.errors+=errors.length
     if(errors.length)throw errors[0].reason
     assert(performance.now()-start<90000&&process.memoryUsage().heapUsed<2**30)
    }
   }
   const {readUnits,writeUnits}=lab.stats()
   report.stages.push({concurrency,completed,highWater,pending:planned-completed,readUnits,writeUnits,
    latency:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,pair(v)])),samples,
    eventLoopP95ms:loop.percentile(95)/1e6,cpu:process.cpuUsage(cpu),heap:[before.heapUsed,process.memoryUsage().heapUsed]})
   await lab.save('pressure',report)
  }
 }finally{
  loop.disable()
  await clean()
  report.elapsed=performance.now()-start
  await lab.save('pressure',report)
 }
 for(const api of actors)assert(!(await api(route,{items})).values.some(Boolean))
}
