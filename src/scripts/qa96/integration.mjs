import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {performance} from 'node:perf_hooks'

const all=[
 'grid','budget','layers','map','search','discovery','private-idea','places',
 'today','switching','saved','compare-long','creation','edits','planner','travel','hours','slots','dates','roles',
 'currency','finance','drafts','reading','return','storyplan','merge','social','photos','post',
 'profile','navigation','tabs','message','pagination','guides','publication','survey',
]
export default async function integration(lab,modules){
 const names=modules??process.env.QA96_MODULES?.split(',')??all
 assert(names.length&&names.every(name=>all.includes(name))&&new Set(names).size===names.length)
 const reports=[]
 for(const name of names){
  const root=lab.root+'/'+name
  await mkdir(root,{recursive:true})
  const save=async (file,obj)=>writeFile(root+'/'+file+'.json',JSON.stringify(obj,null,2)+'\n')
  const shot=(p,file)=>p.screenshot({path:root+'/'+file+'.png',animations:'disabled'})
  // Individual experiments measure smaller windows with reset(). Keep
  // each window for the suite summary, including fixture preparation.
  const windows=[]
  const reset=()=>{const window=lab.reset();windows.push(window);return window}
  const part={...lab,root,run:lab.run+'-'+name,save,shot,reset}
  reset()
  console.log('QA96 start',name)
  const began=performance.now()
  let ok=false
  try{
   const suite=await import('./'+name+'.mjs')
   await suite.default(part)
   ok=true
  }catch(e){
   const message=String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,1100)
   console.error('QA96 failed',name,message)
  }
  const events=windows.flatMap(s=>s.events)
  const counters=Object.fromEntries(['api','bodyBytes','photoBytes','attemptedExternal','readUnits','writeUnits'].map(key=>
   [key,windows.reduce((n,s)=>n+s[key],0)]))
  const latency=events.filter(e=>typeof e[3]==='number').map(e=>e[3]).sort((a,b)=>a-b)
  const errors=events.filter(e=>e[0]==='browser')
  const row={name,ok:ok&&!errors.length,elapsedMs:Math.round(performance.now()-began),...counters,
   browserErrors:errors,apiSample:latency.length,medianMs:latency[Math.floor(latency.length/2)]??null}
  reports.push(row)
  console.log('QA96 result',JSON.stringify(row))
  await lab.save('integration',reports)
 }
 assert.deepEqual(reports.filter(r=>!r.ok).map(r=>r.name),[])
}
