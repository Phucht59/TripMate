// QA27_CASES=steady. Both builds use the same browser, emulators and seed.
// The lab owns the only servers and browser contexts. Never load a remote URL.
import assert from 'node:assert/strict'
import {AsyncLocalStorage} from 'node:async_hooks'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {mkdirSync,mkdtempSync,realpathSync,symlinkSync,unlinkSync,lstatSync,readFileSync} from 'node:fs'
import {resolve,join,dirname,relative,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {build} from 'vite'
import {client} from '../qa96/client.mjs'
import {posts} from '../qa96/posts.mjs'

const ref='2e3e4040893fb74f5e2396d4329262b4c73e994a'
const panels=[
 ['feed','/community','.tm-feed [data-feed-id]'],
 ['saved','/saved','.tm-library a[href="/places/da-lat"]'],
]
const windowMs=2000,quietMs=850,limitMs=15000
const now=()=>performance.now()
// The B07 comparison uses the same request accounting and archived build.
export {previous,trace,monitor,mount,ref}

// Same isolation as rollback.mjs. Extract only regular files and bind the
// archived web client and API to their own versions of workspace packages.
async function previous(lab,result,links){
 const paths=['src/package.json','src/packages','src/data','src/apps/web','src/services/api/package.json',
  'src/services/api/index.ts','src/services/api/src','src/services/api/lib',
  'src/services/api/worker-source','src/services/api/stage-vercel-workers.mjs']
 const parent=resolve('.local/qa27')
 mkdirSync(parent,{recursive:true})
 assert.equal(realpathSync(parent),join(realpathSync('.'),'.local','qa27'))
 const dir=mkdtempSync(join(parent,'steady-'))
 result.archive=relative(process.cwd(),dir).split(sep).join('/')
 const git=args=>execFileSync('git',args,{cwd:resolve('..'),maxBuffer:96*1024*1024,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}})
 const list=git(['ls-tree','-r',ref,'--',...paths]).toString().trim().split('\n')
 assert(list.length>0&&list.every(line=>/^100(644|755) blob [0-9a-f]+\tsrc\//.test(line)))
 const archive=git(['archive','--format=tar',ref,...paths])
 result.archiveHash=lab.hash(archive)
 execFileSync('tar',['-xf','-','-C',dir],{input:archive})
 const src=join(dir,'src'),api=join(src,'services/api'),root=join(src,'apps/web'),dist=join(dir,'dist')
 function connect(path,target){
  mkdirSync(dirname(path),{recursive:true})
  symlinkSync(target,path,'junction')
  links.push(path)
  assert.equal(realpathSync(path),realpathSync(target))
 }
 for(const pkg of ['api-contract','design-tokens'])connect(join(src,'node_modules/@tripmate',pkg),join(src,'packages',pkg))
 connect(join(api,'node_modules'),resolve('services/api/node_modules'))
 for(const top of [api,root]){
  const local=createRequire(join(top,'package.json'))
  assert.equal(realpathSync(local.resolve('@tripmate/api-contract/rounds')),realpathSync(join(src,'packages/api-contract/rounds.ts')))
 }
 const archived=path=>import(pathToFileURL(join(api,path)).href)
 await archived('stage-vercel-workers.mjs')
 const {createAuthority}=await archived('index.ts')
 const app=createAuthority({admin:()=>({auth:lab.auth,db:lab.db,projectId:'demo-tripmate-foundation'})})
 await build({root,mode:'device-review',envDir:false,logLevel:'error',build:{outDir:dist,emptyOutDir:false}})
 return {dist,fetch:app.fetch.bind(app)}
}

// Avoid splitting concurrent Firestore work by subtracting overlapping
// global counters. Reproduce lab.mjs's estimate inside the owning request,
// preserving lab.mjs as a separate, authoritative total for reconciliation.
function trace(lab){
 const scope=new AsyncLocalStorage()
 const {db,app}=lab
 const stream=db.requestStream,request=db.request,fetch=app.fetch
 let target=fetch.bind(app),active=0,row
 db.requestStream=async function(method,duplex,input,...args){
  const event=scope.getStore()
  const s=await stream.call(this,method,duplex,input,...args)
  if(!event)return s
  let count=Math.max(1,input?.documents?.length||0),found=0
  event.readUnits+=count
  event.streams++
  const emit=s.emit
  s.emit=function(name,...values){
   const v=values[0]
   if(name==='data'&&(v?.document||v?.found||v?.missing)&&++found>count){event.readUnits++;count++}
   return emit.call(this,name,...values)
  }
  return s
 }
 db.request=async function(method,input,...args){
  const event=scope.getStore()
  const res=await request.call(this,method,input,...args)
  if(event&&method==='commit')event.writeUnits+=input?.writes?.length||0
  return res
 }
 app.fetch=async function(req,...args){
  const sample=row
  active++
  try{
   if(!sample)return await target(req,...args)
   const start=now()
   // Keep endpoint names, never query strings, headers, bodies or tokens.
   const path=new URL(req.url).pathname.replace(/\/(?:[a-f0-9-]{18,}|[^/]{36,})(?=\/|$)/gi,'/:id')
   const event={method:req.method,path,atMs:Math.round(start-sample.start),readUnits:0,writeUnits:0,streams:0}
   sample.requests.push(event)
   return await scope.run(event,async()=>{
    try{
     const response=await target(req,...args)
     event.status=response.status
     return response
    }finally{event.ms=Math.round(now()-start)}
   })
  }finally{active--}
 }
 return {
  use(build){assert.equal(active,0);target=build.fetch??fetch.bind(app)},
  start(sample){assert.equal(active,0);row=sample},
  stop(){row=undefined},
  active:()=>active,
  restore(){app.fetch=fetch;db.requestStream=stream;db.request=request;scope.disable()},
 }
}

// Playwright routing disables HTTP cache for both builds. Serve both dist
// trees the same way, forbidding fallback to another build's assets.
async function mount(lab,p,dist){
 const root=realpathSync(dist)
 await p.route('**/*',async r=>{
  const request=r.request(),url=new URL(request.url())
  if(url.origin!==lab.baseURL||/^\/(v1|google\.firestore\.v1\.Firestore|(?:identitytoolkit|securetoken)\.googleapis\.com)\//.test(url.pathname))
   return r.fallback() // the lab only permits loopback
  const path=request.isNavigationRequest()?'/index.html':decodeURIComponent(url.pathname)
  const file=resolve(root,'.'+path)
  if(!file.startsWith(root+sep)||!lstatSync(file,{throwIfNoEntry:false})?.isFile()||realpathSync(file)!==file)
   return r.fulfill({status:404,body:''})
  return r.fulfill({path:file})
 })
}

// Long-lived Firestore WebChannel streams do not become idle. Count their
// starts separately. Wait for finite browser requests, API calls and server
// read/write counters to settle, including work after the 2 s checkpoint.
function monitor(p,lab,log){
 const pending=new Set()
 let last=now(),channels=0
 p.on('request',r=>{
  const url=new URL(r.url())
  if(!/^https?:$/.test(url.protocol))return
  if(url.pathname.startsWith('/google.firestore.v1.Firestore/')){channels++;return}
  pending.add(r)
  last=now()
 })
 const end=r=>{if(pending.delete(r))last=now()}
 p.on('requestfinished',end)
 p.on('requestfailed',end)
 async function settle(start,minMs){
  let previous
  while(now()-start<limitMs){
   const {api,readUnits,writeUnits,bodyBytes}=lab.stats()
   const current=[api,readUnits,writeUnits,bodyBytes].join('-')
   if(current!==previous||pending.size||log.active())last=now()
   previous=current
   if(now()-Math.max(last,start+minMs)>=quietMs)return
   await delay(40)
  }
  throw Error('No idle window, outstanding browser requests '+pending.size+', server '+log.active())
 }
 return {channels:()=>channels,settle}
}

async function measure(lab,p,log,net,row,[name,path,selector],fixture){
 const counters=lab.reset(),initialChannels=net.channels()
 const start=now()
 const snapshot=()=>({
  ms:Math.round(now()-start),api:counters.api,readUnits:counters.readUnits,writeUnits:counters.writeUnits,
  bodyBytes:counters.bodyBytes,photoBytes:counters.photoBytes,channels:net.channels()-initialChannels,
  externalBlocked:counters.attemptedExternal,
 })
 row.name=name
 row.requests=[]
 log.start({start,requests:row.requests})
 const timer=setTimeout(()=>{row.at2s=snapshot()},windowMs)
 try{
  await p.goto(path,{waitUntil:'commit'})
  // As in QA96 benchmark, require the target to survive two rendered frames.
  const hit=await p.waitForFunction(selector=>{
   if(![...document.querySelectorAll(selector)].some(e=>e.getBoundingClientRect().height>0)){
    window.__steadyReady=false
    return false
   }
   if(!window.__steadyReady){window.__steadyReady=true;return false}
   return Math.round(performance.now())
  },selector)
  row.early=snapshot()
  row.browserMs=await hit.jsonValue()
  await net.settle(start,windowMs)
  row.quiet=snapshot()
  assert(row.at2s)
  assert.equal(new URL(p.url()).pathname,path)
  const items=await p.locator(selector).evaluateAll(nodes=>nodes.map(el=>el.dataset.feedId||el.getAttribute('href')))
  assert(items.length>0)
  if(name==='feed')assert(items.every(id=>fixture.ids.includes(id)),'Unexpected feed item')
  row.items={count:items.length,orderHash:lab.hash(JSON.stringify(items)),setHash:lab.hash(JSON.stringify([...items].sort()))}
  row.afterVisible=row.quiet.readUnits-row.early.readUnits
  row.after2s=row.quiet.readUnits-row.at2s.readUnits
  row.unattributed=Object.fromEntries(['readUnits','writeUnits'].map(k=>[k,row.quiet[k]-row.requests.reduce((sum,r)=>sum+r[k],0)]))
  row.browserErrors=counters.events.filter(e=>e[0]==='browser').length
  assert.equal(row.quiet.api,row.requests.length,'Missing API trace')
  assert(row.requests.length>0&&row.requests.every(r=>r.status>=200&&r.status<400),'Failed or missing API response')
  assert.equal(row.browserErrors,0)
  assert.equal(row.quiet.externalBlocked,0)
  row.complete=true
 }finally{clearTimeout(timer);log.stop()}
}

function summary(samples){
 const stats=values=>{
  const sorted=[...values].sort((a,b)=>a-b),mid=sorted.length>>1
  return {min:sorted[0],median:sorted[mid],max:sorted.at(-1)}
 }
 return Object.entries(Object.groupBy(samples,s=>[s.version,s.width,s.name,s.cycle].join('/'))).map(([key,rows])=>{
  assert.equal(rows.length,3)
  const costs=phase=>Object.fromEntries(['ms','api','readUnits','writeUnits','bodyBytes'].map(k=>[k,stats(rows.map(s=>s[phase][k]))]))
  return {key,n:rows.length,early:costs('early'),at2s:costs('at2s'),quiet:costs('quiet'),
   afterVisible:stats(rows.map(s=>s.afterVisible)),after2s:stats(rows.map(s=>s.after2s))}
 })
}

function compare(samples){
 return samples.filter(r=>r.version==='current').map(row=>{
  const {width,session,cycle,name}=row
  const before=samples.find(r=>r.version==='base'&&r.width===width&&r.session===session&&r.cycle===cycle&&r.name===name)
  const delta=phase=>Object.fromEntries(['api','readUnits','writeUnits','bodyBytes'].map(k=>[k,row[phase][k]-before[phase][k]]))
  return {width,session,cycle,name,sameTargets:row.items.setHash===before.items.setHash,
   sameOrder:row.items.orderHash===before.items.orderHash,early:delta('early'),at2s:delta('at2s'),quiet:delta('quiet')}
 })
}

export default async function steady(lab){
 const env=process.env
 assert.equal(env.TRIPMATE_RUN_KIND,'canonical-ephemeral')
 assert.equal(env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(env.VITE_FIREBASE_PROJECT_ID,env.GCLOUD_PROJECT)
 assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 assert.equal(env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829')
 assert.equal(lab.baseURL,'https://127.0.0.1:4173')
 assert(!env.VERCEL&&!env.GOOGLE_APPLICATION_CREDENTIALS&&!env.FIREBASE_SERVICE_ACCOUNT_JSON&&!env.FIREBASE_SERVICE_ACCOUNT_BASE64)
 const links=[],samples=[],currentOnly=env.QA27_STEADY_CURRENT_ONLY==='1'
 const result={run:lab.run,start:new Date(),ref:currentOnly?null:ref,windowMs,quietMs,limitMs,samples,
  notes:['Edge. New context per session. Hard navigation per panel. Cycle 1 reuses browser storage, not HTTP cache.',
   'Same QA96 posts and Da Lat fixture, local web and API builds. API bytes uncompressed. No setup/login counts.',
   'Changes are current minus base. Target hashes cover rendered feed IDs or the saved Da Lat link only.',
   'Quiet is at least 850 ms after both the 2 s checkpoint and the last finite request. Learning is off in the seed.',
   'Only Admin SDK streams and commits. WebChannel starts counted separately, no client read estimate. Not a billing report.']}
 const save=()=>lab.save('steady',result)
 let log,fixture,undoSave,checkRestored
 try{
  const builds={current:{dist:resolve('.local/qa96/dist')}}
  if(!currentOnly)builds.base=await previous(lab,result,links)
  result.indexHashes=Object.fromEntries(Object.entries(builds).map(([v,b])=>[v,lab.hash(readFileSync(join(b.dist,'index.html')))]))
  const owner=await client(lab,0)
  assert.equal((await owner('/v1/account/community')).enabled,false,'Initial seed must not opt in to learning')
  const stored=await owner('/v1/saved/da-lat')
  const readPosts=async()=>(await lab.db.collection('beta2Posts').get()).docs.map(d=>[d.id,d.data()])
  const original=await readPosts()
  checkRestored=async()=>{
   assert.deepEqual(await readPosts(),original,'Post fixture not restored')
   assert.deepEqual(await owner('/v1/saved/da-lat'),stored,'Saved fixture not restored')
  }
  if(!stored){
   await owner('/v1/saved/place/da-lat',{enabled:true},'PUT')
   undoSave=async()=>{await owner('/v1/saved/place/da-lat',{enabled:false},'PUT')}
  }
  fixture=await posts(lab)
  assert.equal(fixture.ids.length,24)
  result.fixture={count:fixture.ids.length,postHash:lab.hash(JSON.stringify(fixture.records)),alreadySaved:Boolean(stored)}
  await save()
  log=trace(lab)
  for(const [width,height] of [[390,844],[1536,699]]){
   for(let session=0;session<3;session++){
    const order=Object.keys(builds)
    if((session+(width===390?1:0))%2)order.reverse()
    for(const version of order){
     const build=builds[version]
     log.use(build)
     const p=await lab.open({width,height,mobile:width===390})
     try{
      await mount(lab,p,build.dist)
      const net=monitor(p,lab,log)
      lab.reset()
      await lab.login(p,0)
      await net.settle(now(),0)
      assert.equal(lab.stats().attemptedExternal,0)
      for(const cycle of [0,1])for(const panel of (cycle+session)%2?[...panels].reverse():panels){
       const row={version,width,height,session,cycle}
       samples.push(row)
       await measure(lab,p,log,net,row,panel,fixture)
       await save()
      }
     }finally{await p.context().close()}
    }
   }
  }
  assert.equal(samples.length,currentOnly?24:48)
  result.summary=summary(samples)
  if(!currentOnly)result.comparisons=compare(samples)
  result.reconciled=samples.every(r=>r.unattributed.readUnits===0&&r.unattributed.writeUnits===0)
  result.complete=true
 }finally{
  log?.restore()
  try{
   try{await fixture?.undo()}finally{await undoSave?.()}
   if(checkRestored){await checkRestored();result.restored=true}
  }finally{
   for(const link of links.reverse()){
    assert(lstatSync(link).isSymbolicLink())
    unlinkSync(link)
   }
   result.end=new Date()
   await save()
  }
 }
}
