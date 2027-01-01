// QA27_CASES=reportAccess. Only the local emulator is used. Hold the
// realtime channel so that a rejected HTTP read must revoke stale UI itself.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {client} from '../qa96/client.mjs'
import {generate} from '../qa96/fixture.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
import {current,enter,row} from './expense-flow.mjs'

const panel=p=>p.locator('.tm-cost-report')
const open=p=>btn(p,'Xem báo cáo chi phí')
const preview=p=>btn(panel(p),'Xem trước tệp CSV')
const csv=p=>btn(panel(p),'Tải bản tóm tắt CSV')
const endpoint=t=>'/v1/trips/'+t.id+'/expenses'
const verification=(t,scope)=>url=>url.pathname===endpoint(t)&&url.searchParams.get('visibility')===scope&&
 url.searchParams.get('snapshot')==='1'&&url.searchParams.has('known')

async function prepare(lab,t,p,r){
 const member=await client(lab,1)
 const mine=r.scope==='private'
 const input={operationId:lab.hash(t.id+'entry').slice(0,20),baseRevision:1,originalAmount:78000,
  currency:'VND',category:'Ăn uống',note:'Bữa trưa bên hồ',visibility:r.scope,
  splitWith:mine?[]:[t.users[1]],...(mine&&{independentPrivate:true})}
 await member(endpoint(t),input)
 await lab.login(p,1)
 if(mine)await enter(p,t)
 else{
  await p.goto(t.url.replace('/planner','/expenses'))
  await see(p,'Đã chi chung')
 }
 await row(p).first().waitFor()
 await open(p).waitFor()
 const observed=await current(p)
 assert.equal(observed.rows.length,1)
 assert.equal(observed.total,78000)
 return member
}

async function revoke(lab,t,p,r,member){
 const grant=t.root.collection('grants').doc(t.users[1])
 assert.equal((await grant.get()).get('state'),'ACTIVE')
 await grant.update({state:'REVOKED',epoch:1})
 const act={open,preview,export:csv}[r.stage](p)
 assert(await act.isVisible(),'The HTTP denial must be exercised before any grant signal')
 const [response]=await Promise.all([
  p.waitForResponse(res=>verification(t,r.scope)(new URL(res.url()))),
  act.click()
 ])
 r.denied=response.status()
 assert.equal(r.denied,404)
 await member(endpoint(t)+'?visibility='+r.scope+'&snapshot=1',undefined,'GET',404)
 await p.locator('.tm-trip-unavailable').waitFor()
 await settle(p)
 r.after={rows:await row(p).count(),reports:await panel(p).count(),buttons:await open(p).count()}
 assert.deepEqual(r.after,{rows:0,reports:0,buttons:0})
 assert.doesNotMatch(await p.locator('body').innerText(),/78[., ]?000|Bữa trưa bên hồ/)
 assert.equal(r.downloads,0)
 await lab.shot(p,'report-access-'+r.scope+'-'+r.stage)
}

async function reopen(lab,t,p,r){
 const [file]=await Promise.all([p.waitForEvent('download'),csv(p).click()])
 assert.equal(file.suggestedFilename(),'TripMate-chi-rieng.csv')
 assert.match(await readFile(await file.path(),'utf8'),/"VND","78000"/)
 await panel(p).waitFor({state:'detached'})
 await settle(p)
 // Delay only the next verification. Record what is visible while that
 // request is outstanding, then let the actual response reach the page.
 const match=verification(t,r.scope)
 const gate=Promise.withResolvers()
 const hold=async route=>{await gate.promise;await route.fallback()}
 await p.route(match,hold)
 try{
  await Promise.all([p.waitForRequest(req=>match(new URL(req.url()))),open(p).click()])
  await panel(p).waitFor()
  await settle(p)
  r.pending={checking:await panel(p).getByRole('status').isVisible(),amounts:await panel(p).locator('dd').count(),
   preview:await preview(p).count(),export:await csv(p).count()}
  await lab.shot(p,'report-pending-'+r.width)
  assert.deepEqual(r.pending,{checking:true,amounts:0,preview:0,export:0})
  await see(panel(p),'Đang kiểm tra')
 }finally{gate.resolve()}
 await preview(p).waitFor()
 await see(panel(p),/78[., ]?000/)
 await p.unroute(match,hold)
 await p.keyboard.press('Escape')
 await panel(p).waitFor({state:'detached'})
 assert.equal(r.downloads,1)
}

export default async function reportAccess(lab){
 const results=[]
 for(const width of [390,1536])for(const stage of ['open','preview','export','reopen']){
  const scope=width===390||stage==='reopen'?'private':'shared'
  const name=width+'-'+stage
  const t=await generate(lab,'report-access-'+name)
  const p=await lab.open(width===390?{width,height:844,mobile:true}:{})
  const r={width,scope,stage,downloads:0,heldSignals:0,checks:[]}
  results.push(r)
  const signals=Promise.withResolvers()
  p.on('download',()=>r.downloads++)
  p.on('response',res=>{
   if(verification(t,scope)(new URL(res.url())))r.checks.push(res.status())
  })
  try{
   if(stage!=='reopen')await p.route(url=>url.pathname.startsWith('/google.firestore.v1.Firestore/Listen/'),async route=>{
    r.heldSignals++
    await signals.promise
    await route.abort().catch(()=>{})
   })
   const member=await prepare(lab,t,p,r)
   if(stage!=='open'){await open(p).click();await preview(p).waitFor()}
   if(stage==='export'||stage==='reopen'){await preview(p).click();await csv(p).waitFor()}
   if(stage==='reopen')await reopen(lab,t,p,r)
   else await revoke(lab,t,p,r,member)
   assert.deepEqual(r.checks,{open:[404],preview:[200,404],export:[200,200,404],reopen:[200,200,200,200]}[stage])
   r.ok=true
  }catch(error){
   r.error=String(error.stack??error).replaceAll(lab.f.password,'[removed]').slice(0,700)
   await lab.shot(p,'fail-report-'+name)
  }finally{
   signals.resolve()
   await p.context().close()
   await lab.save('report-access',results)
  }
 }
 assert.deepEqual(results.filter(r=>!r.ok).map(r=>[r.width,r.stage]),[])
}
