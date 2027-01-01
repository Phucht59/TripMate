import assert from 'node:assert/strict'
import {generate} from '../qa96/fixture.mjs'
import {client} from '../qa96/client.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
import {pick,head} from '../qa96/today.mjs'
const clock='2027-01-01T15:26:24+07:00',today='2027-01-01'
async function run(lab,name,probe){
 lab.visitTime(clock)
 const results=[]
 for(const [width,height] of [[390,844],[1536,699]]){
  const seed=name+'-'+width
  const f=await generate(lab,seed,{start:today,trip:{endDate:today,title:'Trong ngày '+seed}})
  await lab.db.doc('beta2Accounts/'+f.users[0]+'/trips/'+f.id).create({id:f.id,fromDay:today,throughDay:today})
  const p=await lab.open({width,height,mobile:width<900,clock})
  const r={width}
  results.push(r)
  try{
   await lab.login(p,0)
   await p.goto(f.url)
   await p.locator('.tm-trip-phase').first().waitFor()
   await probe(p,f,r,lab)
  }catch(e){await lab.shot(p,name+'-fail-'+width);throw e}
  finally{await lab.save(name,results);await p.context().close()}
 }
 return results
}
async function tools(p,name){
 const item=btn(p,name)
 if(!await item.isVisible())await p.locator('summary[aria-label="Công cụ chuyến đi"]').first().click()
 await item.click()
 const d=p.getByRole('dialog').last()
 await d.waitFor()
 return d
}
export async function packing(lab){
 const rows=await run(lab,'packing',async(p,f,r,lab)=>{
  const d=await tools(p,/^Chuẩn bị · Hành lý/)
  await btn(d,'Gợi ý hành lý').click()
  await see(d,'Chưa có dự báo')
  const papers=d.getByRole('checkbox',{name:'Giấy tờ tùy thân'})
  await papers.uncheck()
  const weather=d.locator('select[name=weather]')
  await weather.selectOption('rain')
  await see(d,'Áo mưa')
  r.rain=await d.innerText()
  await d.locator('select[name=style]').selectOption('hike')
  await weather.selectOption('cold')
  r.cold=await d.innerText()
  r.paper=await papers.isChecked()
  await lab.shot(p,'packing-'+r.width)
 })
 for(const r of rows){assert.match(r.rain,/giả định/);assert(!r.paper);for(const name of ['Đèn pin','Giày đi bộ','Áo ấm'])assert(r.cold.includes(name))}
}
export async function prep(lab){
 const rows=await run(lab,'preparation',async(p,f,r,lab)=>{
  const d=await tools(p,/^Chuẩn bị · Hành lý/)
  await btn(d,'Thêm mục riêng').click()
  const field=name=>d.locator('[name="'+name+'"]')
  await field('title').fill('Dây sạc')
  await field('code').fill('QA-DEMO')
  await field('contact').fill('QA-PRIVATE')
  await field('cancel').fill('2027-01-03')
  await field('note').fill('Cất riêng')
  for(const k of ['pack','task','booking'])await field('kind').selectOption(k)
  r.roundTrip=await Promise.all(['code','contact','cancel','title','note'].map(k=>field(k).inputValue()))
  await field('kind').selectOption('pack')
  r.valid={}
  const save=btn(d,'Lưu riêng')
  for(const v of ['-1','365','366','0.5','','0']){
   await field('days').fill(v)
   r.valid[v]=await save.isEnabled()
   if(v==='-1')await lab.shot(p,'days-'+r.width)
  }
  const saved=p.waitForRequest(q=>q.url().endsWith('/preparation') && q.method()==='POST')
  await save.click()
  const data=(await saved).postDataJSON().value
  assert(!data.code&&!data.contact&&!data.cancellation)
  await see(d,'Dây sạc')
  await see(d,'01/01/2027')
  r.saved=true
  const peer=await client(lab,1)
  const other=await peer('/v1/trips/'+f.id+'/preparation')
  r.private=!/Dây sạc|QA-DEMO|Cất riêng/.test(JSON.stringify(other))
  await lab.shot(p,'prep-'+r.width)
  const box=d.getByRole('checkbox',{name:/Dây sạc/})
  const daily=await lab.open({width:r.width,height:r.width===390?844:699,mobile:r.width<900,clock})
  try{
   await lab.login(daily,0)
   await daily.goto('/today')
   await head(daily).waitFor()
   await pick(daily,f)
   const reminder=daily.locator('.tm-prep-open[data-preview=true]')
   await see(reminder,'Cần xem 1')
   await see(reminder,'Dây sạc')
   r.today=[await reminder.getAttribute('aria-label')]
   await lab.shot(daily,'today-prep-'+r.width)
   const change=p.waitForResponse(res=>res.request().method()==='POST'&&new URL(res.url()).pathname.endsWith('/preparation'))
  await box.click()
   assert((await change).ok())
  await see(d,'Đã xong')
  assert(await box.isChecked())
   const done=daily.waitForResponse(res=>new URL(res.url()).pathname.endsWith('/'+f.id+'/preparation')&&res.ok())
   await daily.reload()
   assert((await (await done).json()).items.find(item=>item.title==='Dây sạc').done)
   await reminder.waitFor()
   await settle(daily)
   r.today.push(await reminder.getAttribute('aria-label'))
   assert(!r.today[1].includes('Cần xem'))
   await lab.shot(daily,'today-done-'+r.width)
  }finally{await daily.context().close()}
  r.done=true
 })
 for(const r of rows){
  assert.deepEqual(r.roundTrip,['QA-DEMO','QA-PRIVATE','2027-01-03','Dây sạc','Cất riêng'])
  assert.deepEqual(r.valid,{'-1':false,'365':true,'366':false,'0.5':false,'':false,'0':true})
  assert(r.saved&&r.private&&r.done)
 }
}
export async function assignment(lab){
 const rows=await run(lab,'team',async(p,f,r,lab)=>{
  const d=await tools(p,'Ý tưởng và việc nhóm')
  await btn(d,'Việc nhóm').click()
  await btn(d,'Giao việc').click()
  const field=name=>d.locator('[name="'+name+'"]')
  await field('task').fill('Mua vé nhóm')
  await field('member').selectOption({index:1})
  await field('daysBefore').fill('0')
  const same=field('backup').locator('option').nth(1)
  r.disabled=await same.isDisabled()
  if(!r.disabled)await field('backup').selectOption({index:1})
  const save=btn(d,'Lưu phân công')
  r.duplicateBlocked=r.disabled||await save.isDisabled()
  await lab.shot(p,'team-'+r.width)
  await field('backup').selectOption('')
  await save.click()
  const done=btn(d,'Đánh dấu đã xong')
  await done.click()
  await btn(d,'Mở lại việc').waitFor()
  r.done=true
 })
 assert(rows.every(r=>r.duplicateBlocked&&r.done))
}
export async function poll(lab){
 const rows=await run(lab,'round',async(p,f,r,lab)=>{
  const d=await tools(p,'Bình chọn nhóm')
  await btn(d,'Tạo vòng mới').click()
  const field=name=>d.locator('[name="'+name+'"]')
  await field('options').fill('Đà Lạt\nHội An')
  r.days=await field('days').inputValue()
  r.hours=await field('hours').inputValue()
  await field('days').fill('1')
  await lab.shot(p,'round-'+r.width)
  await btn(d,'Lưu nháp bình chọn').click()
  await btn(d,'Sửa nháp').waitFor()
  const open=btn(d,'Mở bình chọn')
  r.openBlocked=!(await open.isVisible())||await open.isDisabled()
  r.text=await d.innerText()
  const path='/v1/trips/'+f.id+'/rounds'
  const call=await client(lab,0)
  const now=await call(path)
  r.deadline=now.round.setup.deadline
  await lab.shot(p,'draft-'+r.width)
  let status
  try{await call(path,{action:'open',expected:now.version,operationId:lab.hash('open-'+r.width).slice(0,20)});status=200}
  catch(e){status=e.message.match(/rounds (\d+)/)?.[1]??'failure'}
  r.openStatus=Number(status)
  if(r.openStatus===409){
   const peer=await client(lab,1)
   assert.equal((await peer(path)).round,null)
   const action=(name,expected,fields={})=>({action:name,expected,operationId:lab.hash(name+JSON.stringify(fields)+expected+r.width).slice(0,20),...fields})
   await peer(path,action('open',now.version),'POST',403)
   const start='2027-01-02',end=start
   const day=Date.parse(start+'T00:00:00+07:00')
   const setup={...now.round.setup,start,end,deadline:day}
   await call(path,action('draft',now.version,{setup}),'POST',422)
   setup.deadline=day-3600000
   await call(path,action('draft',now.version,{setup}))
   const drafted=await call(path)
   assert.equal(drafted.round.setup.deadline,setup.deadline)
   const openRound=action('open',drafted.version)
   if(r.width===390){
    lab.visitTime('2027-01-01T23:00:01+07:00')
    try{
     await call(path,openRound,'POST',409)
     assert.equal((await call(path)).round.state,'draft')
     r.race='expired'
    }finally{lab.visitTime(clock)}
   }else{
    await call(path,openRound)
    await call(path,openRound)
    const seen=await peer(path)
    assert.equal(seen.round.state,'open')
    r.race='shared-once'
   }
  }
 })
 for(const r of rows){assert.equal(r.days,'1');assert(r.openBlocked);assert.equal(r.deadline,null);assert.equal(r.openStatus,409);assert(r.race)}
}
export async function lifecycle(lab){
 const rows=await run(lab,'lifecycle',async(p,f,r,lab)=>{
  const phase=p.locator('.tm-trip-phase').first()
  const toggle=async(name,state)=>{
   await p.locator('summary[aria-label="Quản lý chuyến đi"]').first().click()
   await btn(p,name).click()
   await assert.doesNotReject(async()=>{for(let j=0;j<35;j++){if((await f.root.get()).get('state')===state)return;await new Promise(res=>setTimeout(res,120))}throw Error('state')})
   await p.reload()
   await phase.waitFor()
   await settle(p)
   return phase.innerText()
  }
  r.before=await phase.innerText()
  r.closed=await toggle('Đóng chuyến đi','CLOSED')
  await lab.shot(p,'closed-'+r.width)
  await p.goto('/trips')
  const group=p.locator('.tm-trip-group').filter({hasText:f.trip.title})
  r.group=await group.getAttribute('data-phase')
  await lab.shot(p,'groups-'+r.width)
  await p.goto(f.url)
  r.open=await toggle('Mở lại chuyến đi','OPEN')
 })
 for(const r of rows){
  assert.equal(r.before,'Đang đi');assert.equal(r.closed,'Đã đóng');assert.equal(r.group,'closed');assert.equal(r.open,r.before)
 }
}
