// QA27_CASES=stability. Optional QA27_LOOPS=1,6,11,15 for an explicitly
// partial diagnostic. QA27_SOAK=1 runs all 90 steps at real wall-clock pace.
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {isDeepStrictEqual as same} from 'node:util'
import {btn,see} from '../qa96/finance.mjs'
import {cafes,settle} from '../qa96/layers.mjs'
import {posts} from '../qa96/posts.mjs'
import {fill} from '../qa96/reading.mjs'
import {create} from './e41.mjs'
import {add,current,database,enter,report} from './expense-flow.mjs'
import {anchor,targets} from './stability-visual.mjs'

const frames=[
 [390,844],[320,700],[768,1024],[844,390],[1024,768],
 [1280,720],[360,800],[412,915],[375,667],[1366,768],
 [320,700,1],[390,844,3],[844,390,6],[768,1024,7],[1366,768,9],
]
const names=['Tải lại 4 mốc','Sổ chung trống','Sổ riêng, báo cáo','1 thành viên','Album, dấu chân','Trở về 4 mốc',
 'Bảng tin 24 bài','Lên lịch','Trở lại bài','Cà phê dưới 50k','Esc sau 08:00','Về Cộng đồng']
const clock='2027-01-01T14:59:00+07:00'
const term='cà phê Đà Lạt dưới 50k'
const feed='.tm-feed [data-feed-id][data-component=social-post]'
const action='a[href="/trips/new?from=post"]'
const stops='.tm-plan-step button.tm-plan-row'
const ids=p=>p.locator(feed).evaluateAll(rows=>rows.map(e=>e.dataset.feedId))
const slots=async p=>{
 await p.locator(stops).nth(3).waitFor()
 return p.locator(stops).evaluateAll(rows=>rows.map(e=>[e.querySelector('time')?.innerText,e.querySelector('.tm-stop-description>strong')?.innerText]))
}
const check=(row,ok,what)=>{if(!ok)row.issues.push(what)}
const tab=(p,name)=>p.locator('.tm-trip-tabs').getByRole('link',{name,exact:true}).click()
const time=()=>new Date().toISOString()
const fields=rows=>rows.map(({id,title,time,placeId,date})=>({id,title,time,placeId,date}))

// Keep actual elapsed time independent of the itinerary date. The browser
// clock is never advanced here. Each observation tests live, expected state.
async function monitor(p,row,until,verify){
 const initial=new URL(p.url()).pathname
 row.samples=[]
 while(performance.now()<until){
  await pause(Math.min(10000,until-performance.now()))
  const sample=await targets(p)
  row.samples.push({at:time(),...sample})
  assert(sample.centers>0)
  assert.equal(sample.path,initial)
  assert.equal(sample.overflow,0)
  assert.equal(sample.covered.length,0)
  await verify()
 }
}

function tripSteps(lab,t,witness,p,expected){
 const want=t.points.map(s=>[s.time,s.title])
 async function compare(r){
  r.sessions=await Promise.all([slots(p),slots(witness)])
  r.stored=fields((await t.read()).activities)
  check(r,r.sessions.every(rows=>same(rows,want))&&same(r.stored,fields(t.points)),'Stop identity, order, time or title changed')
 }
 const ledger=async()=>{
  const s=await current(p)
  assert.equal(s.total,expected)
  assert.equal(s.rows.length,expected===78000?1:2)
 }
 const member=p.locator('.tm-member-list .tm-member')
 const map=btn(p,'Bản đồ dấu chân')
 const evening=btn(p,/Chi tiết 19:00/)
 return [
  async r=>{
   await p.goto(t.url)
   await slots(p)
   await Promise.all([p.reload(),witness.reload()])
   await compare(r)
   return async()=>{for(const page of [p,witness])assert.deepEqual(await slots(page),want)}
  },
  async r=>{
   await tab(p,'Chi phí')
   r.transition=await targets(p)
   await see(p,'Đã chi chung')
   const empty=p.locator('.tm-ledger[data-shared=true][data-empty=true]')
   await empty.waitFor()
   r.ledger=await current(p)
   check(r,same(r.ledger,{total:0,rows:[]}), 'Unexpected shared ledger')
   return async()=>assert(await empty.isVisible())
  },
  async r=>{
   await btn(p,'Chỉ mình tôi').click()
   r.transition=await targets(p)
   await see(p,'Đã chi riêng')
   await p.locator('[data-expense-id]').nth(expected===78000?0:1).waitFor()
   r.ledger=await current(p)
   r.database=await database(t)
   check(r,r.ledger.total===expected&&r.database.total===expected&&r.database.shared===0&&
    same(r.database.rows,expected===78000?[78000]:[2000,78000])&&r.ledger.rows.length===r.database.rows.length,'Private ledger mismatch')
   r.report=await report(lab,p,r.id,expected)
   check(r,r.report.valid&&r.report.first.reduce((n,v)=>n+v,0)===expected&&r.report.active?.[1],
    'Category/date/preview/CSV or dialog focus mismatch')
   await p.keyboard.press('Escape')
   await p.locator('.tm-cost-report').waitFor({state:'hidden'})
   return ledger
  },
  async r=>{
   await tab(p,'Thành viên')
   r.transition=await targets(p)
   await member.first().waitFor()
   r.members=await member.count()
   check(r,r.members===1,'Unexpected member count')
   return async()=>assert.equal(await member.count(),1)
  },
  async r=>{
   await tab(p,'Kỷ niệm')
   await see(p,'Đăng ảnh kèm chuyến đi')
   r.album=await btn(p,'Album').getAttribute('aria-pressed')
   await map.click()
   r.transition=await targets(p)
   await see(p,'Đánh dấu Đã ghé trong Hôm nay để xem')
   r.map=await map.getAttribute('aria-pressed')
   check(r,r.album==='true'&&r.map==='true','Album/map selection')
   return async()=>assert.equal(await map.getAttribute('aria-pressed'),'true')
  },
  async r=>{
   await tab(p,'Lịch trình')
   await compare(r)
   await evening.click()
   const panel=p.locator('.tm-planner-inspector,.tm-plan-inspector-sheet').filter({visible:true}).first()
   await panel.waitFor()
   await btn(panel,/^Đóng( chi tiết)?$/).click()
   r.transition=await targets(p)
   await panel.waitFor({state:'hidden'})
   await settle(p)
   r.evening=await anchor(evening)
   check(r,r.evening.focus&&r.evening.hit,'19:00 focus or center lost')
   return async()=>{assert.deepEqual(await slots(p),want);assert((await anchor(evening)).focus)}
  },
 ]
}

function feedSteps(lab,f,p,pos){
 let list,selected,initial,places
 const target=()=>p.locator(feed).nth(pos-1).locator(action)
 const q=p.getByRole('searchbox'),compare=btn(p,'So sánh')
 async function restored(r){
  await p.locator(feed).nth(23).waitFor()
  await settle(p)
  r.ids=await ids(p)
  r.anchor=await anchor(target())
  r.drift=r.anchor.top-initial.top
  check(r,same(r.ids,list)&&r.anchor.id===selected,'Post order or identity changed')
  check(r,r.anchor.focus,'Post action focus lost')
  check(r,r.anchor.hit&&r.anchor.visible,'Post action center obstructed or action out of view')
  check(r,Math.abs(r.drift)<=4,'Post action moved by more than 4 px')
  return async()=>{assert.deepEqual(await ids(p),list);const a=await anchor(target());assert(a.focus&&a.hit)}
 }
 return [
  async r=>{
   list=r.ids=await fill(p,lab)
   selected=r.selected=list[pos-1]
   places=r.places=f.records[f.ids.indexOf(selected)].placeIds
   await target().evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
   await settle(p)
   initial=r.anchor=await anchor(target())
   check(r,list.length===24&&new Set(list).size===24&&list.every(id=>f.ids.includes(id)),'Incomplete feed')
   check(r,initial.hit&&initial.visible,'Selected action obstructed')
   return async()=>{assert.deepEqual(await ids(p),list);assert((await anchor(target())).hit)}
  },
  async r=>{
   await target().click()
   r.transition=await targets(p)
   await btn(p,'Về bài viết').waitFor()
   r.expected={id:selected,placeIds:places}
   r.picker=await p.locator('.tm-journey-settings > summary').filter({hasText:'Chọn điểm dừng'}).first().innerText()
   r.source=await p.evaluate(()=>history.state?.usr?.sourcePost)
   check(r,r.source===selected&&r.picker.endsWith(places.length+'/'+places.length),'Post source or selected stops mismatch')
   return async()=>assert(await btn(p,'Về bài viết').isVisible())
  },
  async r=>{
   await btn(p,'Về bài viết').click()
   r.transition=await targets(p)
   return restored(r)
  },
  async r=>{
   await p.getByRole('link',{name:'Khám phá',exact:true}).first().click()
   r.transition=await targets(p)
   await q.fill(term)
   await q.press('Enter')
   await p.locator('.tm-category-results>section>.tm-category-venues .tm-venue-price').nth(1).waitFor()
   assert.equal(await p.locator('.tm-venue-price:visible').count(),2)
   r.prices=await p.locator('.tm-venue-price').evaluateAll(rows=>rows.map(el=>({budget:el.dataset.budget,text:el.innerText})))
   check(r,same(r.prices.map(row=>row.budget).sort(),['above','above','depends','depends']),'Coffee budget classes changed')
   r.scope=await p.getByLabel('Phạm vi mức chi').inputValue()
   r.query=await q.inputValue()
   check(r,r.scope==='person'&&r.query===term,'Price scope or query lost')
   return async()=>assert.equal(await q.inputValue(),term)
  },
  async r=>{
   await compare.click()
   await cafes(p)
   const d=p.getByRole('dialog')
   r.limit=await d.locator('input[type=text]').inputValue()
   const arrival=d.locator('input[type=time]')
   await arrival.fill('08:00')
   await see(d.getByRole('region',{name:'Cà phê Tùng'}),'Trong giờ niêm yết')
   await arrival.focus()
   r.arrival=await arrival.inputValue()
   await p.keyboard.press('Escape')
   r.transition=await targets(p)
   await d.waitFor({state:'hidden'})
   await settle(p)
   r.compare=await anchor(compare)
   check(r,r.limit==='50.000'&&r.arrival==='08:00'&&new URL(p.url()).pathname==='/explore'&&
    await q.inputValue()===term&&r.compare.focus&&r.compare.hit,'Escape lost scope, position or comparison focus')
   return async()=>{assert.equal(await q.inputValue(),term);assert((await anchor(compare)).focus)}
  },
  async r=>{
   await p.goBack()
   r.transition=await targets(p)
   await p.waitForURL('**/community')
   return restored(r)
  },
 ]
}

// Natural ranking can move a two-place post into a historically single-place
// position. Keep the actual 24 IDs and add a separate probe only if needed.
async function singleStop(lab,f,log){
 const p=await lab.open({width:390,height:844,mobile:true,clock})
 const r=log.additional={task:'Lên lịch từ một điểm dừng',start:time(),issues:[]}
 try{
  const list=await fill(p,lab)
  const pos=list.findIndex(id=>f.records[f.ids.indexOf(id)]?.placeIds.length===1)
  assert(pos>=0,'No one-stop post in the isolated fixture')
  r.pos=pos+1
  r.selected=list[pos]
  const link=p.locator(feed).nth(pos).locator(action)
  await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await settle(p)
  r.anchor=await anchor(link)
  assert(r.anchor.hit&&r.anchor.visible)
  await link.click()
  await btn(p,'Về bài viết').waitFor()
  r.picker=await p.locator('.tm-journey-settings > summary').filter({hasText:'Chọn điểm dừng'}).first().innerText()
  r.source=await p.evaluate(()=>history.state?.usr?.sourcePost)
  assert.equal(r.source,r.selected)
  assert(r.picker.endsWith('1/1'))
 }catch(e){
  r.issues.push(String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,820))
  throw e
 }finally{
  r.end=time()
  await lab.shot(p,'stability-additional-single').finally(()=>p.context().close())
 }
}

export default async function stability(lab){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 const wanted=process.env.QA27_LOOPS?.split(',').map(Number)??frames.map((_,i)=>i+1)
 assert(wanted.every(i=>Number.isInteger(i)&&i>=1&&i<=frames.length)&&new Set(wanted).size===wanted.length)
 const soak=process.env.QA27_SOAK==='1'
 assert(!soak||wanted.length===15,'The observed two-hour variant needs the complete matrix')
 const start=performance.now()
 const log={start:time(),mode:soak?'observed':'fast',clock,zone:'Asia/Ho_Chi_Minh',wanted,steps:[],mutations:[]}
 const save=async()=>{
  log.elapsedMs=Math.round(performance.now()-start)
  log.failures=log.steps.filter(r=>r.issues.length).map(r=>r.id)
  log.passed=log.steps.filter(r=>r.end&&!r.issues.length).length
  log.pickers=log.steps.filter(r=>r.picker).map(r=>({id:r.id,pos:r.pos,source:r.source,picker:r.picker}))
  log.observations=log.steps.reduce((n,s)=>n+(s.samples?.length??0),0)
  await lab.save('stability',log)
 }
 await save()
 lab.visitTime(clock)
 let t,witness,f,total=0
 try{
  for(let i=0;i<frames.length;i++){
   if(!wanted.includes(i+1))continue
   const [width,height,pos]=frames[i]
   const p=await lab.open({width,height,mobile:width<1024,clock})
   try{
    if(!pos){
     if(!t){
      t=await create(lab,'stability')
      await Promise.all(t.users.slice(1).map(uid=>t.root.collection('grants').doc(uid).delete()))
      witness=await lab.open({width:1280,height:720,clock})
      await lab.login(witness,0)
     }
     const expected=i<5?78000:80000
     if(total!==expected){
      await enter(witness,t)
      if(!total)await add(witness,78)
      if(expected===80000)await add(witness,2)
      const stored=await database(t)
      log.mutations.push({at:time(),stored})
      assert.equal(stored.total,expected)
      total=expected
      await witness.goto(t.url)
     }
     await lab.login(p,0)
    }else if(!f){
     await witness?.context().close()
     witness=null
     f=await posts(lab)
    }
    const steps=pos?feedSteps(lab,f,p,pos):tripSteps(lab,t,witness,p,total)
    for(const [j,run] of steps.entries()){
     const id='R'+String(i*6+j+1).padStart(2,'0')
     const row={id,width,height,pos,task:names[(pos?6:0)+j],start:time(),issues:[]}
     const began=performance.now()
     const offset=lab.stats().events.length
     log.steps.push(row)
     try{
      const verify=await run(row)
      await settle(p)
      row.stable=await targets(p)
      check(row,row.stable.centers>0&&!row.stable.covered.length&&!row.stable.overflow,'No targets, obstructed center or horizontal overflow')
      row.actionMs=Math.round(performance.now()-began)
      if(soak)await monitor(p,row,start+80000*log.steps.length,verify)
     }catch(e){
      row.issues.push(String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,820))
      row.failure=await targets(p).catch(()=>null)
     }
     row.errors=lab.stats().events.slice(offset).filter(event=>event[0]==='browser'||event[2]>=500)
     check(row,!row.errors.length,'Client or server error')
     await lab.shot(p,id).catch(e=>row.issues.push('Screenshot '+e.name))
     row.end=time()
     row.elapsedMs=Math.round(performance.now()-began)
     await save()
    }
   }finally{await p.context().close()}
  }
  if(wanted.filter(i=>i>10).length===5&&!log.pickers.some(r=>r.picker.endsWith('1/1')))await singleStop(lab,f,log)
 }catch(e){
  log.error=String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,820)
  throw e
 }finally{
  await witness?.context().close()
  await f?.undo()
  lab.visitTime(null)
  log.end=time()
  await save()
 }
 assert.equal(log.steps.length,wanted.length*6)
 assert.deepEqual(log.failures,[],'Failed stability steps '+log.failures.join(', '))
}
