// QA27_CASES=rollback. Two Hono authorities share one disposable emulator.
// No checkout, second server, network deployment or production login.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {mkdirSync,mkdtempSync,realpathSync,symlinkSync,unlinkSync,lstatSync} from 'node:fs'
import {resolve,join,dirname,relative,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {client} from '../qa96/client.mjs'
import {generate} from '../qa96/fixture.mjs'
import {example} from '../qa96/guides.mjs'
import {bookmarkRepresentation} from '../../packages/api-contract/social.ts'

const ref='2e3e4040893fb74f5e2396d4329262b4c73e994a'
const paths=['src/package.json','src/packages','src/data','src/services/api/package.json',
 'src/services/api/index.ts','src/services/api/src','src/services/api/lib',
 'src/services/api/worker-source','src/services/api/stage-vercel-workers.mjs']

async function previous(lab,result,links){
 const parent=resolve('.local/qa27')
 mkdirSync(parent,{recursive:true})
 assert.equal(realpathSync(parent),join(realpathSync('.'),'.local','qa27'))
 const dir=mkdtempSync(join(parent,'rollback-'))
 result.archive=relative(process.cwd(),dir).split(sep).join('/')
 const git=args=>execFileSync('git',args,{cwd:resolve('..'),maxBuffer:48*1024*1024})
 const list=git(['ls-tree','-r',ref,'--',...paths]).toString().trim().split('\n')
 assert(list.length>0&&list.every(line=>/^100(644|755) blob [0-9a-f]+\tsrc\//.test(line)),'Only regular archived source files are supported')
 const archive=git(['archive','--format=tar',ref,...paths])
 result.archiveBytes=archive.length
 execFileSync('tar',['-xf','-','-C',dir],{input:archive})
 const src=join(dir,'src'),api=join(src,'services/api')
 function connect(path,target){
  mkdirSync(dirname(path),{recursive:true})
  symlinkSync(target,path,'junction')
  links.push(path)
  assert.equal(realpathSync(path),realpathSync(target))
 }
 for(const pkg of ['api-contract','design-tokens'])connect(join(src,'node_modules/@tripmate',pkg),join(src,'packages',pkg))
 connect(join(api,'node_modules'),resolve('services/api/node_modules'))
 const fromOld=createRequire(join(api,'index.ts'))
 assert.equal(realpathSync(fromOld.resolve('@tripmate/api-contract/rounds')),realpathSync(join(src,'packages/api-contract/rounds.ts')))
 const archived=path=>import(pathToFileURL(join(api,path)).href)
 await archived('stage-vercel-workers.mjs')
 const {createAuthority}=await archived('index.ts')
 const admin=()=>({auth:lab.auth,db:lab.db,projectId:'demo-tripmate-foundation'})
 const authority=createAuthority({admin})
 return {app:authority,request:await client({...lab,app:authority},0)}
}

// Preserve original HTTP status even if the archived API cannot decode a
// newer schema. Never persist the request, emulator token or raw response.
async function inspect(lab,app,path,input){
 let outcome
 const request=await client({...lab,app:{request:async(...args)=>{
  const res=await app.request(...args)
  outcome={status:res.status,code:(await res.clone().json().catch(()=>null))?.code}
  return res
 }}},0)
 try{await request(path,input)}
 catch(error){if(!outcome||outcome.status===200||error.name!=='AssertionError')throw error}
 return outcome
}

async function bookmarks(lab,old,r){
 const current=await client(lab,0)
 const peer=await client(lab,1)
 const items=['vn-thuy-ta','vn-ca-phe-tung'].map(id=>({kind:'place',id}))
 const path=i=>'/v1/saved/place/'+items[i].id
 const individual=api=>Promise.all(items.map((_,i)=>api(path(i),null,'GET',200,bookmarkRepresentation)))
 const batch=async api=>(await api('/v1/saved/markers',{items})).values
 const initial=await individual(current)
 const stored=await Promise.all(items.map(entry=>current('/v1/saved/'+entry.id)))
 assert.deepEqual(stored.map(Boolean),initial)
 r.initial=initial
 const other=await batch(peer)
 try{
  await current(path(0),{enabled:!initial[0]},'PUT')
  r.current=await batch(current)
  assert.deepEqual(r.current,[!initial[0],initial[1]])
  r.archivedBatch=await inspect(lab,old.app,'/v1/saved/markers',{items})
  assert([404,405].includes(r.archivedBatch.status))
  r.individual=await individual(old.request)
  assert.deepEqual(r.individual,r.current)
  await old.request(path(1),{enabled:!initial[1]},'PUT')
  r.forward=await batch(current)
  assert.deepEqual(r.forward,[!initial[0],!initial[1]])
  assert.deepEqual(await individual(current),r.forward)
  assert.deepEqual(await batch(peer),other)
  r.peerUnchanged=true
 }finally{
  for(let i=0;i<items.length;i++)await current(path(i),{enabled:initial[i],collectionId:stored[i]?.collectionId},'PUT')
  assert.deepEqual(await batch(current),initial)
  assert.deepEqual(await Promise.all(items.map(entry=>current('/v1/saved/'+entry.id))),stored)
 }
}

async function ledger(lab,old,r){
 const now=await client(lab,0)
 const t=await generate(lab,'rollback-ledger')
 const route='/v1/trips/'+t.id+'/expenses'
 const legacy=route+'?visibility=private',modern=legacy+'&snapshot=1'
 const charge=(value,op)=>({operationId:lab.hash('restore-ledger-'+op).slice(0,20),baseRevision:1,originalAmount:value,
  currency:'VND',category:'Ăn uống',note:'Nước',visibility:'private',splitWith:[],independentPrivate:true})
 const totals=async(api)=>{
  const overview=await api(route+'/overview')
  const rows=(await api(legacy)).items.map(item=>item.originalAmount).sort((a,b)=>a-b)
  return {rows,total:overview.privateActual.VND,shared:overview.sharedActual.VND??0}
 }
 const first=charge(78000,'A'),second=charge(2000,'B')
 await now(route,first)
 const initial=await now(modern)
 r.current=await totals(now)
 assert.deepEqual(r.current,{rows:[78000],total:78000,shared:0})
 const probe=modern+'&known='+encodeURIComponent(initial.ledger.plan.version)
 const oldPage=await old.request(probe)
 r.withoutSnapshot=!oldPage.ledger&&!oldPage.unchanged
 assert(r.withoutSnapshot)
 assert.deepEqual(oldPage.items,initial.items)
 r.legacy=await totals(old.request)
 assert.deepEqual(r.legacy,r.current)
 await old.request(route,first)
 await old.request(route,second)
 await now(route,second)
 const fresh=await now(probe)
 r.forward=await totals(now)
 assert.deepEqual(r.forward,{rows:[2000,78000],total:80000,shared:0})
 assert.equal(fresh.ledger.actual.VND,80000)
 assert.equal(fresh.items.length,2)
 assert.notEqual(fresh.ledger.plan.version,initial.ledger.plan.version)
 assert.equal((await now(modern+'&known='+encodeURIComponent(fresh.ledger.plan.version))).unchanged,true)
 assert.deepEqual(await totals(old.request),r.forward)
 assert.equal((await (await client(lab,1))(modern)).items.length,0)
 for(const app of [old.app,lab.app]){
  const viewer=await client({...lab,app},2)
  await viewer(modern,undefined,'GET',404)
 }
 r.viewerDenied=true
 r.replayedOnce=true
}

// A deposit is a ledger row but is not yet spend. A legacy writer could
// leave a new reader with an obsolete row list and a matching spend total.
async function deposits(lab,old,r,blockers){
 const now=await client(lab,0)
 const t=await generate(lab,'rollback-deposit')
 const base='/v1/trips/'+t.id
 const path=base+'/expenses?visibility=shared&snapshot=1'
 const write=base+'/finance/expenses'
 const before=await now(path)
 const version=before.ledger.plan.version
 const probe=path+'&known='+encodeURIComponent(version)
 const lines=[{uid:t.users[0],minorAmount:50000}]
 const body={kind:'purchase',deposit:true,originalAmount:50000,category:'Lưu trú',currency:'VND',
  note:'Cọc phòng',operationId:lab.hash('rollback-held').slice(0,20),allocation:{paid:lines,method:'exact',weights:lines}}
 const held=await old.request(write,body)
 const after=await now(path)
 const conditional=await now(probe)
 r.mixed={initial:before.items.length,stored:after.items.length,unchanged:!!conditional.unchanged}
 assert.equal(after.items.length,1)
 assert.equal(after.items[0].deposit,'held')
 assert.deepEqual(before.ledger.actual,after.ledger.actual)
 if(conditional.unchanged)blockers.push('deposits.legacy-writer')
 const refund={kind:'refund',sourceId:held.id,expected:held.id,minorAmount:50000,
  note:'Trả cọc',operationId:lab.hash('rollback-returned').slice(0,20)}
 await now(write,refund)
 await now(write,refund)
 const latest=await now(probe)
 r.forward={rows:latest.items.length,versionChanged:latest.ledger.plan.version!==version}
 assert(r.forward.versionChanged&&!latest.unchanged)
 assert.equal(latest.items.length,2)
 assert(latest.items.some(x=>x.deposit==='returned'))
 assert.deepEqual(before.ledger.actual,latest.ledger.actual)
}

async function rounds(lab,old,r,blockers){
 const now=await client(lab,0)
 const start=new Date(Date.now()+7*86400000).toISOString().slice(0,10)
 const t=await generate(lab,'rollback-round',{start,trip:{endDate:start}})
 const path='/v1/trips/'+t.id+'/rounds'
 const draft=async(deadline,tag)=>({action:'draft',expected:(await now(path)).version,
  operationId:lab.hash('rollback-poll-'+tag).slice(0,20),
  setup:{kind:'destination',options:['Hội An','Hạ Long'],multiple:false,suggestions:false,start,end:start,days:1,deadline}})
 const valid=Date.now()+3600000
 await old.request(path,await draft(valid,'legacy'))
 r.legacyDraft=(await now(path)).round.setup.deadline
 assert.equal(r.legacyDraft,valid)
 await now(path,await draft(null,'unscheduled'))
 const unscheduled=await now(path)
 assert.equal(unscheduled.round.setup.deadline,null)
 r.archivedRead=await inspect(lab,old.app,path)
 if(r.archivedRead.status!==200)blockers.push('rounds.deadline=null')
 const fresh=await now(path)
 assert.deepEqual(fresh.round,unscheduled.round)
 assert.equal(fresh.version,unscheduled.version)
 const open={action:'open',expected:fresh.version,operationId:lab.hash('rollback-open').slice(0,20)}
 await now(path,open,'POST',409)
 r.undatedOpenRejected=true
 // Synthetic owner chooses a deadline. This must not be automated on
 // other people's drafts to make an older binary appear compatible.
 await now(path,await draft(valid,'approved'))
 const restored=await old.request(path)
 assert.equal(restored.round.setup.deadline,valid)
 assert.deepEqual(restored.round,(await now(path)).round)
 r.compatibleAfterOwnerChoice=true
}

async function guides(lab,old,r,blockers){
 const now=await client(lab,0)
 const input={...example,visibility:'members',operationId:lab.hash('rollback-guide').slice(0,20)}
 const route='/v1/guides',lookup=route+'/status'
 const standard=await old.request(route,input)
 assert.equal((await now(lookup,input)).id,standard.id)
 assert.equal((await now(route,input)).id,standard.id)
 assert.equal((await now(route+'/'+standard.id)).version,1)
 r.replayedLegacy=true
 const day=example.itinerary[0]
 const parallel={...input,operationId:lab.hash('rollback-parallel').slice(0,20),
  itinerary:[{...day,parallelTimes:['09:00'],stops:day.stops.map((s,i)=>i===1?{...s,time:'09:00'}:s)}]}
 const receipt=await now(route,parallel)
 const path=route+'/'+receipt.id
 const before=await now(path)
 assert.deepEqual(before.itinerary[0].parallelTimes,['09:00'])
 r.archivedRead=await inspect(lab,old.app,path)
 r.archivedLookup=await inspect(lab,old.app,lookup,parallel)
 if(r.archivedRead.status!==200)blockers.push('guides.parallelTimes')
 if(r.archivedLookup.status!==200)blockers.push('guides.status')
 const after=await now(path)
 assert.equal((await now(lookup,parallel)).id,receipt.id)
 assert.equal((await now(route,parallel)).id,receipt.id)
 assert.deepEqual(after.itinerary,before.itinerary)
 assert.equal(after.version,1)
 assert.equal((await lab.db.doc('beta2Guides/'+receipt.id).collection('versions').get()).size,1)
 r.forward={version:after.version,parallelTimes:after.itinerary[0].parallelTimes}
}

export default async function rollback(lab){
 const env=process.env
 assert.equal(env.TRIPMATE_RUN_KIND,'canonical-ephemeral')
 assert.equal(env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 assert.equal(env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829')
 assert(!env.VERCEL&&!env.GOOGLE_APPLICATION_CREDENTIALS&&!env.FIREBASE_SERVICE_ACCOUNT_JSON&&!env.FIREBASE_SERVICE_ACCOUNT_BASE64)
 const result={run:lab.run,ref,start:new Date(),project:env.GCLOUD_PROJECT,checks:[],blockers:[]}
 const save=()=>lab.save('rollback',result)
 const links=[]
 try{
  lab.visitTime(null)
  const old=await previous(lab,result,links)
  await save()
  for(const [name,fn] of Object.entries({bookmarks,ledger,rounds,guides,deposits})){
   const check={name}
   result.checks.push(check)
   try{await fn(lab,old,check,result.blockers);check.completed=true}
   catch(e){check.error=String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,620)}
   await save()
  }
  result.allChecksExecuted=result.checks.every(c=>c.completed)
  result.fullRollbackSafeInSample=result.allChecksExecuted&&!result.blockers.length
  assert(result.allChecksExecuted,'See rollback.json for incomplete checks')
 }finally{
  for(const link of links.reverse()){
   assert(lstatSync(link).isSymbolicLink())
   unlinkSync(link)
  }
  result.linksRemoved=true
  result.end=new Date()
  await save()
 }
}
