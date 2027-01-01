// QA27_CASES=ledgerEdges QA27_OFFLINE=1. Real local responses are delayed
// at precise points. No mocked permissions, ledger snapshots or receipts.
import assert from 'node:assert/strict'
import {generate} from '../qa96/fixture.mjs'
import {client} from '../qa96/client.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
import {amount,current,database,enter,report,row,save,sheet} from './expense-flow.mjs'
import {download,queue} from './e55.mjs'

const dayNow=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10)
const mobile={width:390,height:844,mobile:true}
const panel=p=>p.locator('.tm-cost-report')
const open=p=>btn(p,'Xem báo cáo chi phí')
const csv=p=>btn(panel(p),'Tải bản tóm tắt CSV')
const preview=p=>btn(panel(p),'Xem trước tệp CSV')
const route=t=>'/v1/trips/'+t.id+'/expenses'
const visibleAmount=(p,thousands)=>p.locator('.tm-ledger[data-shared=false]>strong')
 .filter({hasText:new RegExp(thousands+'[., ]?000')}).waitFor()
const now=()=>Math.round(performance.now())

async function write(lab,t,account,op,value,previous){
 const api=await client(lab,account)
 await api(route(t),{operationId:lab.hash(t.id+op).slice(0,20),baseRevision:1,originalAmount:value,
  currency:'VND',category:'Ăn uống',note:'Nước',visibility:'private',splitWith:[],independentPrivate:true,
  ...(previous&&{expenseId:previous.id,expectedVersion:previous.version})})
 const page=await api(route(t)+'?visibility=private&snapshot=1')
 assert.equal(page.ledger.actual.VND,value)
 return page.items[0]
}

// Hold only the first matching real response. A cancelled fetch is recorded
// separately and always released, even if a UI assertion fails mid-test.
async function delayed(p,t,event,kind,act,whileHeld){
 const path=route(t)
 const matches=url=>url.pathname===path&&(kind==='receipt'?!url.search:url.searchParams.has('known'))
 const captured=Promise.withResolvers(),release=Promise.withResolvers(),finished=Promise.withResolvers()
 let pending=false,timer
 const start=now()
 const handle=async r=>{
  if(pending)return r.fallback()
  pending=true
  try{
   const response=await r.fetch()
   const body=await response.json()
   event.response={status:response.status(),unchanged:body.unchanged,version:body.ledger?.plan?.version,atMs:now()-start}
   captured.resolve()
   await release.promise
   event.releaseMs=now()-start
   await r.fulfill({response}).catch(()=>{event.cancelled=true})
  }catch(e){event.handlerError=e.name;captured.reject(e);await r.abort().catch(()=>{})}
  finally{finished.resolve()}
 }
 await p.route(matches,handle)
 try{
  await Promise.all([act(),Promise.race([captured.promise,new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error('No '+kind+' reached the response barrier')),10000)
  })])])
  assert.equal(event.response.status,200)
  await whileHeld()
 }finally{
  clearTimeout(timer)
  release.resolve()
  if(pending)await finished.promise
  await p.unroute(matches,handle)
 }
 assert(!event.handlerError)
}

async function review(p){
 await open(p).click()
 await preview(p).click()
 await csv(p).waitFor()
}
async function verify(lab,t,p,r,expected){
 await visibleAmount(p,expected/1000)
 r.convergedMs=now()-r.startChange
 r.observed=await current(p)
 r.confirmed=await database(t)
 assert.equal(r.observed.total,expected)
 assert.equal(r.confirmed.total,expected)
 assert.equal(r.confirmed.shared,0)
 assert.equal(r.observed.rows.length,r.confirmed.rows.length)
 r.export=await report(lab,p,'edges-'+r.name,expected)
 assert(r.export.valid)
 assert.equal(r.downloads,1)
}

async function manual(lab,t,p,r){
 const initial=await write(lab,t,0,'first',77000)
 await enter(p,t)
 await row(p).locator('.tm-expense-row-menu summary').click()
 await p.getByText('Sửa',{exact:true}).filter({visible:true}).first().click()
 assert.equal(await amount(p).inputValue(),'77.000')
 await amount(p).fill('79000')
 await write(lab,t,0,'second',78000,initial)
 await save(p).click()
 const draft=btn(sheet(p),/Bản của bạn/)
 await draft.waitFor()
 assert(await btn(sheet(p),'Cập nhật bản nháp').isDisabled())
 if(r.name==='manual'){
  await draft.click()
  await btn(sheet(p),'Cập nhật bản nháp').click()
  assert.equal(await amount(p).inputValue(),'79.000')
  r.unsaved=await database(t)
  assert.equal(r.unsaved.total,78000)
  r.startChange=now()
  await save(p).click()
 }else{
  r.startChange=now()
  await btn(sheet(p),'Đóng').click()
 }
 await sheet(p).waitFor({state:'hidden'})
 await verify(lab,t,p,r,r.name==='manual'?79000:78000)
 assert.equal(r.observed.rows.length,1)
}

async function scope(lab,t,p,r){
 const initial=await write(lab,t,0,'first',77000)
 await enter(p,t)
 await delayed(p,t,r,'verification',()=>open(p).click(),async()=>{
  await see(panel(p),'Đang kiểm tra')
  assert.equal(await preview(p).count(),0)
  await p.keyboard.press('Escape')
  await panel(p).waitFor({state:'hidden'})
  await btn(p,'Chi phí chung').click()
  await see(p,'Đã chi chung')
  await write(lab,t,0,'newer',78000,initial)
 })
 await settle(p)
 r.shared=await current(p)
 assert.deepEqual(r.shared,{total:0,rows:[]})
 assert.equal(await panel(p).count(),0)
 assert.equal(r.downloads,0)
 await lab.shot(p,'edges-shared')
 r.startChange=now()
 await btn(p,'Chỉ mình tôi').click()
 await verify(lab,t,p,r,78000)
}

async function lostAccess(lab,t,p,r){
 const peer=r.name==='viewer'
 const account=peer?1:0
 await write(lab,t,account,'first',78000)
 await enter(p,t)
 await review(p)
 const releaseRole=Promise.withResolvers(),roleRead=Promise.withResolvers()
 if(peer)await p.route(url=>url.pathname==='/v1/trips/'+t.id,async route=>{
  try{
   const fresh=await route.fetch()
   roleRead.resolve((await fresh.json()).role)
   await releaseRole.promise
   await route.fulfill({response:fresh})
  }catch(e){roleRead.resolve(e.name);await route.abort().catch(()=>{})}
 },{times:1})
 try{
 await delayed(p,t,r,'export',()=>csv(p).click(),async()=>{
  assert(await csv(p).isDisabled())
  if(peer){
   await t.root.collection('grants').doc(t.users[1]).update({role:'VIEWER',epoch:1})
   const member=await client(lab,1)
   await member(route(t)+'?visibility=private&snapshot=1',undefined,'GET',404)
  }else{
   const other=await p.context().newPage()
   other.setDefaultTimeout(9000)
   await other.goto('/settings')
   await btn(other,'Đăng xuất').click()
   await other.locator('.tm-settings-grid a[href="/auth"]').waitFor()
   await lab.login(other,1)
   await p.bringToFront()
  }
  await panel(p).waitFor({state:'hidden'})
 })
 if(peer){
  // React Activity keeps hidden DOM mounted while the role read is pending.
  // Deliver the old CSV response first and verify the user cannot see or
  // activate it. Then check physical removal after the new role is committed.
  let timer
  try{
   r.freshRole=await Promise.race([roleRead.promise,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('No role verification reached the response barrier')),9000)
   })])
  }finally{clearTimeout(timer)}
  assert.equal(r.freshRole,'VIEWER')
  await settle(p)
  r.whileChecking={mounted:await row(p).count(),visible:await row(p).filter({visible:true}).count(),
   report:await panel(p).filter({visible:true}).count(),downloads:r.downloads}
  assert.equal(r.whileChecking.visible,0)
  assert.equal(r.whileChecking.report,0)
  assert.equal(r.whileChecking.downloads,0)
  assert.doesNotMatch(await p.locator('body').innerText(),/78[., ]?000/)
  await lab.shot(p,'edges-viewer-checking')
 }
 }finally{releaseRole.resolve()}
 if(peer)await p.locator('.tm-trip-workspace[data-role=VIEWER]').waitFor()
 await settle(p)
 r.route=new URL(p.url()).pathname.split('/').at(-1)
 r.privateRows=await row(p).count()
 r.reportOpen=await panel(p).count()
 await lab.shot(p,'edges-'+r.name)
 assert.equal(r.downloads,0)
 assert.equal(r.reportOpen,0)
 assert.equal(r.privateRows,0)
 assert.doesNotMatch(await p.locator('body').innerText(),/78[., ]?000/)
 const own=t.root.collection('expensePrivate').doc(t.users[account])
 assert.equal((await own.get()).get('actual.VND'),78000)
 const second=t.root.collection('expensePrivate').doc(t.users[1-account])
 assert.equal((await second.collection('items').get()).size,0)
}

async function receipt(lab,t,p,r){
 const uid=t.users[0],day=t.trip.startDate
 await lab.db.doc('beta2Accounts/'+uid+'/trips/'+t.id).create({id:t.id,fromDay:day,throughDay:day})
 const b=await lab.open({...mobile,offline:true})
 try{
  await lab.login(b,0)
  await write(lab,t,0,'first',78000)
  await enter(p,t)
  await download(b,t)
  await b.context().setOffline(true)
  await queue(b,2000)
  r.pending=await database(t)
  assert.equal(r.pending.total,78000)
  await review(p)
  await see(panel(p),/78[., ]?000/)
  await b.context().setOffline(false)
  const send=btn(b,'Gửi vào sổ riêng')
  r.sends=0
  b.on('request',req=>{if(req.method()==='POST'&&req.url().endsWith(route(t)))r.sends++})
  await delayed(b,t,r,'receipt',()=>send.click(),async()=>{
   r.startChange=now()
   r.beforeReceipt=await database(t)
   assert.deepEqual(r.beforeReceipt.rows,[2000,78000])
   assert(await send.isDisabled())
   await lab.shot(b,'edges-waiting-receipt')
   await csv(p).click()
   await panel(p).getByRole('alert').waitFor()
   await lab.shot(p,'edges-stale-preview')
   assert.equal(await csv(p).count(),0)
   assert.equal(r.downloads,0)
   await p.keyboard.press('Escape')
   await panel(p).waitFor({state:'hidden'})
  })
  await see(b,'Đã ghi vào chi phí riêng.')
  await see(b,'Chờ gửi · 0')
  await verify(lab,t,p,r,80000)
  assert.deepEqual(r.confirmed,r.beforeReceipt)
  assert.equal(r.sends,1)
 }finally{await b.context().close()}
}

export default async function ledgerEdges(lab){
 assert.equal(process.env.TRIPMATE_OFFLINE,'on')
 const cases={cancel:manual,manual,scope,viewer:lostAccess,switch:lostAccess,receipt}
 const rows=[]
 for(const [name,fn] of Object.entries(cases)){
  const day=dayNow()
  const t=await generate(lab,'ledger-edge-'+name,{start:day,trip:{endDate:day}})
  const p=await lab.open(['manual','viewer','scope'].includes(name)?mobile:{})
  const r={name,width:p.viewportSize().width,downloads:0}
  const start=now(),reads=lab.stats().readUnits
  rows.push(r)
  p.on('download',()=>r.downloads++)
  try{
   await lab.login(p,name==='viewer'?1:0)
   await fn(lab,t,p,r)
   r.ok=true
  }catch(e){
   r.error=String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,800)
   await lab.shot(p,'fail-ledger-'+name)
  }finally{
   r.elapsedMs=now()-start;r.readsWithOracle=lab.stats().readUnits-reads
   await p.context().close()
   await lab.save('ledger-edges',rows)
  }
 }
 assert.deepEqual(rows.filter(r=>!r.ok).map(r=>r.name),[])
}
