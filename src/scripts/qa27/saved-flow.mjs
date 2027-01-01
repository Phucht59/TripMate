import assert from 'node:assert/strict'
import {client} from '../qa96/client.mjs'
import {btn,see,textBox} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'

// B05. Keep the reference account, its collections, and its trips untouched.
// Each viewport has its own initially empty account from seed-beta2-demo.
const devices=[[320,700,7],[390,844,8],[1536,699,9]]
const date='2027-01-01',clock=date+'T14:59:00+07:00'
const city='Đà Lạt',other='Hội An'
const coffee='Cà phê Tùng',lake='Hồ Xuân Hương'
const coffeeId='vn-ca-phe-tung',lakeId='da-lat'
const ids=[coffeeId,lakeId],names=[coffee,lake],times=['09:15','10:30']
const path=id=>'/v1/saved/place/'+id
const form=p=>p.locator('form.tm-departure')
const field=(p,key)=>form(p).locator('[name="'+key+'"]')
const create=p=>btn(form(p),'Tạo chuyến đi')
const stop=(p,name)=>p.getByRole('checkbox',{name,exact:true})
const move=(p,name)=>p.getByRole('combobox',{name:'Chuyển ngày · '+name,exact:true})
const item=(p,id)=>p.locator('article.tm-library-item a[href="/places/'+id+'"]')
const query=p=>p.getByRole('searchbox',{name:'Tìm trong Đã lưu'})
const dates=async p=>Promise.all(['startDate','endDate'].map(k=>field(p,k).inputValue()))
const cityTitle=async p=>Promise.all(['destination','title'].map(k=>field(p,k).inputValue()))
const ifPost=r=>r.method()==='POST'&&new URL(r.url()).pathname==='/v1/trips'

async function fixture(lab,actor){
 const api=await client(lab,actor)
 const {uid}=await lab.auth.getUserByEmail((await lab.credentials(actor)).email)
 const account=lab.db.doc('beta2Accounts/'+uid)
 const saved=account.collection('saved')
 const savedIds=async()=> (await saved.get()).docs.map(doc=>doc.id).sort()
 assert.deepEqual(await savedIds(),[])
 await api(path(lakeId),{enabled:true},'PUT')
 const initial=await saved.doc(lakeId).get()
 assert.equal(initial.get('kind'),'place')
 // The detail endpoint legitimately returns null for unsaved items. The
 // shared QA96 client expects an object, so read state via marker flags.
 const flags=async()=> (await api('/v1/saved/markers',{items:ids.map(id=>({kind:'place',id}))})).values
 const verify=async present=>{
  const expected=present?[lakeId,coffeeId]:[lakeId]
  const list=await api('/v1/saved?kind=place')
  assert.deepEqual(list.items.map(x=>x.id).sort(),expected)
  assert(list.items.every(x=>x.available&&x.kind==='place'&&x.title===names[ids.indexOf(x.id)]))
  assert.deepEqual(await savedIds(),expected)
  assert((await saved.doc(lakeId).get()).updateTime.isEqual(initial.updateTime),'The original lake was modified')
  assert.deepEqual(await flags(),[present,true])
  if(present)assert.equal((await api(path(coffeeId))).id,coffeeId)
  return expected
 }
 return {api,uid,verify,flags}
}

async function bookmark(p,button,enabled){
 const [res]=await Promise.all([p.waitForResponse(r=>r.request().method()==='PUT'&&
  new URL(r.url()).pathname===path(coffeeId)),button.click()])
 assert.equal(res.request().postDataJSON().enabled,enabled)
 assert.equal(res.status(),200)
 assert.equal((await res.json()).ok,true)
}

async function library(p,present){
 await btn(p,'Địa điểm').click()
 await item(p,lakeId).waitFor()
 if(present)await item(p,coffeeId).waitFor()
 await p.getByRole('link',{name:/Hồ Xuân Hương.*Đà Lạt/}).first().waitFor()
 const found=await p.locator('article.tm-library-item a[href^="/places/"]').evaluateAll(
  links=>links.map(a=>a.pathname.split('/').at(-1)).sort())
 assert.deepEqual(found,present?[lakeId,coffeeId]:[lakeId])
 return found
}

async function selectPlaces(p,lab,row,actor){
 row.before=await actor.verify(false)
 await p.goto('/places/'+coffeeId)
 await see(p,coffee)
 const save=btn(p,'Lưu địa điểm')
 assert.equal(await save.getAttribute('aria-pressed'),'false')
 await bookmark(p,save,true)
 await btn(p,/Bỏ lưu địa điểm/).waitFor()
 await p.goto('/saved')
 await library(p,true)
 await p.reload()
 row.E12={reload:await library(p,true),persisted:await actor.verify(true)}
 for(const [term,expected] of [['ho xuan huong',[lakeId]],[lake,[lakeId]],['da lat',[lakeId,coffeeId]],['ca phe tung',[coffeeId]]]){
  await query(p).fill(term)
  await item(p,expected[0]).waitFor()
  const links=p.locator('article.tm-library-item a[href^="/places/"]')
  assert.deepEqual(await links.evaluateAll(as=>as.map(a=>a.pathname.slice(8)).sort()),expected)
 }
 const result=p.getByRole('link',{name:/Cà phê Tùng.*Đà Lạt/})
 await result.waitFor()
 assert.equal(await result.getAttribute('href'),'/places/'+coffeeId)
 row.E12.match=await result.innerText()
 await lab.shot(p,'saved-match-'+row.width)
 await btn(p,'Chọn điểm dừng').click()
 await stop(p,coffee).check()
 const picked=p.getByRole('group',{name:'Điểm đã chọn'})
 const remove=btn(picked,'Bỏ chọn '+coffee)
 for(const term of ['xyz999',other]){
  await query(p).fill(term)
  await see(p,'Không có mục phù hợp.')
  await see(p,'Đã chọn 1/20')
  await remove.waitFor()
  assert.deepEqual(await picked.locator('button span').allTextContents(),[coffee])
  assert.equal(await p.locator('article.tm-library-item').count(),0)
  if(term==='xyz999')await lab.shot(p,'saved-empty-'+row.width)
  await btn(p,'Xóa tìm kiếm').click()
  assert.equal(await query(p).inputValue(),'')
  assert(await stop(p,coffee).isChecked())
 }
 await stop(p,lake).check()
 await see(p,'Đã chọn 2/20')
 await btn(p,'Xem lịch nháp').waitFor()
 // Exercise the chip itself, then restore pick order before committing.
 await btn(picked,'Bỏ chọn '+lake).click()
 await see(p,'Đã chọn 1/20')
 assert(!await stop(p,lake).isChecked())
 assert(await stop(p,coffee).isChecked())
 await stop(p,lake).check()
 row.E13=await picked.locator('button span').allTextContents()
 assert.deepEqual(row.E13,names)
 await btn(p,'Xem lịch nháp').click()
 await p.waitForURL('**/trips/new?from=saved')
}

async function checkConflict(p,lab,row,expected){
 await field(p,'destination').fill(other)
 const warning=p.locator('.tm-city-review')
 await warning.waitFor()
 assert(await create(p).isDisabled())
 assert(!await warning.getByRole('checkbox').isChecked())
 const text=await warning.innerText()
 assert(text.includes('Một ngày ở '+other))
 for(const name of expected)assert(text.includes(name+' · '+city),text)
 assert.equal(text.split(' · '+city).length-1,expected.length)
 // Keyboard submission must obey the same guard as the disabled button.
 await form(p).evaluate(el=>el.requestSubmit())
 await settle(p)
 assert.equal(row.creates,0)
 await warning.scrollIntoViewIfNeeded()
 await lab.shot(p,'saved-city-'+expected.length+'-'+row.width)
 await btn(warning,'Đổi thành '+city).click()
 await warning.waitFor({state:'hidden'})
 assert(await create(p).isEnabled())
 assert.deepEqual(await cityTitle(p),[city,city])
 return text
}

async function draft(p,lab,row){
 const duration=p.locator('.tm-route-length select')
 await duration.selectOption('3')
 await move(p,lake).selectOption('3')
 await btn(p,'Chọn ngày đi').click()
 await btn(p,'Trong ngày').click()
 await see(p,'Chuyến đi đã ngắn hơn.')
 assert.deepEqual(await dates(p),[date,date])
 assert.equal(await move(p,lake).inputValue(),'3')
 assert.equal(await move(p,lake).getAttribute('aria-invalid'),'true')
 assert.equal(await move(p,lake).locator('option:checked').textContent(),'Chọn lại')
 assert(await create(p).isDisabled())
 row.E14=await p.locator('.tm-route-line strong').allTextContents()
 assert.deepEqual(row.E14,names)
 await lab.shot(p,'saved-short-'+row.width)
 await btn(p,'3 ngày 2 đêm').click()
 assert.equal(await move(p,lake).inputValue(),'3')
 assert.equal(await move(p,lake).getAttribute('aria-invalid'),'false')
 await btn(p,'Trong ngày').click()
 await move(p,lake).selectOption('1')
 assert.equal(await move(p,coffee).inputValue(),'1')
 row.E15=await checkConflict(p,lab,row,names)
 await field(p,'startDate').fill('2027-01-02')
 row.E16=await dates(p)
 assert.deepEqual(row.E16,['2027-01-02','2027-01-02'])
 await see(p.locator('.tm-date-shift'),'02/01/2027')
 await field(p,'startDate').fill(date)
 assert.deepEqual(await dates(p),[date,date])
 await btn(p,'Thêm giờ · Ngày 1').click()
 const start=p.locator('.tm-saved-hours input[type=time]')
 await p.getByRole('combobox',{name:'Thời gian mỗi điểm'}).selectOption('60')
 await p.getByRole('combobox',{name:'Thời gian giữa hai điểm'}).selectOption('15')
 await start.fill('23:50')
 await see(p,'Kiểm tra giờ địa phương')
 assert.equal(await start.getAttribute('aria-invalid'),'true')
 assert(await create(p).isDisabled())
 assert.equal(await p.locator('.tm-saved-time').count(),0)
 await lab.shot(p,'saved-midnight-'+row.width)
 await start.fill(times[0])
 assert(await create(p).isEnabled())
 row.preview=await p.locator('.tm-route-line .tm-saved-time').allTextContents()
 assert.deepEqual(row.preview,['09:15 – 10:15','10:30 – 11:30'])
 await p.locator('.tm-voyage-settings>summary').click()
 const title='Sáng đầu năm bên hồ '+row.width
 await field(p,'title').fill(title)
 assert.equal(row.creates,0)
 return title
}

async function persist(p,lab,row,actor,title){
 const [response]=await Promise.all([p.waitForResponse(r=>ifPost(r.request())),create(p).click()])
 assert.equal(response.status(),200)
 const command=response.request().postDataJSON()
 assert.deepEqual(command.savedPlaceIds,ids)
 assert.deepEqual(command.savedSchedule,ids.map((placeId,i)=>({placeId,day:1,timing:{time:times[i],minutes:60}})))
 assert(!command.agenda&&!command.firstPlaceId&&!command.postPlaces)
 const {id}=await response.json()
 await p.waitForURL('**/trips/'+id+'/planner*')
 assert.equal(row.creates,1)
 const trip=lab.db.doc('beta2Trips/'+id)
 const stored=(await trip.get()).data()
 assert.equal(stored.ownerUid,actor.uid)
 const attrs=({title,destination,startDate,endDate,timezone})=>[title,destination,startDate,endDate,timezone]
 assert.deepEqual(attrs(stored),[title,city,date,date,'Asia/Ho_Chi_Minh'])
 const stops=activities=>activities.map(a=>[a.placeId,a.title,a.date,a.time,a.visit.minutes])
 const plan=trip.collection('plans').doc('current')
 const entries=(await plan.get()).get('activities')
 assert.deepEqual(stops(entries),ids.map((placeId,i)=>[placeId,names[i],date,times[i],60]))
 assert.equal(new Set(entries.map(a=>a.id)).size,2)
 await p.reload()
 await see(p,title)
 for(const [i,name] of names.entries()){
  const stop=p.locator('button.tm-plan-row').filter({hasText:name})
  await stop.waitFor()
  assert((await stop.innerText()).includes(times[i]))
 }
 await lab.shot(p,'saved-planner-'+row.width)
 const apiResult=await actor.api('/v1/trips/'+id)
 assert.deepEqual(attrs(apiResult.trip),attrs(stored))
 assert.deepEqual(stops(apiResult.activities),stops(entries))
 assert.deepEqual(apiResult.activities.map(a=>a.id),entries.map(a=>a.id))
 row.E17={id,trip:attrs(stored),activities:stops(entries),rejected:[]}
 for(const patch of [{day:3},{timing:{time:'23:50',minutes:60}},{placeId:coffeeId}]){
  const operationId=lab.hash(id+JSON.stringify(patch)).slice(0,20)
  const savedSchedule=command.savedSchedule.map((s,i)=>i?{...s,...patch}:s)
  const result=await actor.api('/v1/trips',{...command,operationId,savedSchedule},'POST',422)
  assert.equal(result.code,'invalid-request')
  row.E17.rejected.push(patch)
 }
 return async()=>assert.deepEqual((await plan.get()).get('activities'),entries)
}

async function unsave(p,lab,row,actor,device,account){
 await p.goto('/saved')
 await library(p,true)
 const card=p.locator('article.tm-library-item').filter({has:p.locator('a[href="/places/'+coffeeId+'"]')})
 await card.locator('summary[aria-label="Thao tác với '+coffee+'"]').click()
 await bookmark(p,btn(card,'Bỏ lưu'),false)
 await item(p,coffeeId).waitFor({state:'detached'})
 await p.reload()
 row.E64={reload:await library(p,false),persisted:await actor.verify(false)}
 const fresh=await lab.open(device)
 try{
  await lab.login(fresh,account)
  await fresh.goto('/saved')
  row.E64.newLogin=await library(fresh,false)
  await lab.shot(fresh,'saved-new-login-'+row.width)
  await fresh.goto('/places/'+coffeeId)
  assert.equal(await btn(fresh,'Lưu địa điểm').getAttribute('aria-pressed'),'false')
 }finally{await fresh.context().close()}
}

async function sample(p,where){
 await p.goto('/explore')
 const q=p.getByRole('searchbox')
 await q.fill(where===city?'da lat':'Hội An 1 ngày')
 await q.press('Enter')
 await btn(p,where===city?/Một buổi sáng quanh hồ/:/Một vòng phố Hội/).click()
 const d=p.getByRole('dialog')
 await d.locator('.tm-sample-times').waitFor()
 await d.getByRole('link',{name:'Dùng lịch này'}).click()
 const sample=p.locator('.tm-sample-create')
 await sample.locator('.tm-sample-times').waitFor()
 assert.deepEqual(await cityTitle(p),[where,where])
 return sample
}

async function changeSource(p,lab,row){
 const origin=await sample(p,other)
 const from=p.url()
 await btn(p,'Từ Đã lưu').click()
 const selected=btn(p.locator('.tm-placement'),lake)
 await selected.click()
 await btn(p,'Trong ngày').click()
 await btn(p,'Xếp thử theo ngày').click()
 const before=async()=>{
  await move(p,lake).waitFor()
  assert.equal(await selected.getAttribute('aria-pressed'),'true')
  assert.equal(await move(p,lake).inputValue(),'1')
  assert.equal(await origin.count(),0)
  const state={place:await cityTitle(p),days:await dates(p),stops:await p.locator('.tm-route-line strong').allTextContents()}
  assert.deepEqual(state,{place:[city,city],days:[date,date],stops:[lake]})
  assert(await create(p).isEnabled())
  return state
 }
 const initial=await before()
 await p.goBack()
 await origin.locator('.tm-sample-times').waitFor()
 assert.equal(p.url(),from)
 assert.deepEqual(await cityTitle(p),[other,other])
 await p.goForward()
 await p.waitForURL('**/trips/new?from=saved')
 row.E63={initial,forward:await before()}
 await lab.shot(p,'saved-forward-'+row.width)
 row.Q52=await checkConflict(p,lab,row,[lake])
}

async function changeSample(p,lab,row){
 const group=await sample(p,city)
 const checkbox=group.getByRole('checkbox')
 const active=async on=>{
  assert.equal(await checkbox.isEnabled(),on)
  assert.equal(await checkbox.isChecked(),on)
  const links=await group.locator('li a[href^="/places/"]').evaluateAll(as=>as.map(a=>a.pathname.slice(8)))
  assert.deepEqual(links,on?[lakeId,'vn-banh-can-tang-bat-ho','vn-thuy-ta']:[])
  assert.equal(await group.locator('li').count(),on?3:0)
  return links
 }
 const original=await active(true)
 await field(p,'destination').fill('Hà Nội')
 await btn(p,'Trong ngày').click()
 assert.deepEqual(await dates(p),[date,date])
 const changed=await active(false)
 await see(group,'Lịch mẫu chỉ áp dụng')
 await lab.shot(p,'saved-inactive-'+row.width)
 await field(p,'destination').fill(city)
 row.Q27={original,changed,restored:await active(true)}
 assert.equal(row.creates,0)
}

async function changeSentence(p,lab,row){
 await p.goto('/trips/new')
 const phrase=textBox(p,'Số người và ngân sách')
 const budget=p.locator('details.tm-companion-budget')
 await phrase.fill('4 người, 1,5 triệu, Đà Lạt')
 await btn(budget,'Mỗi người').waitFor()
 assert.equal(await budget.locator('.tm-ticket-action').count(),0)
 for(const [scope,sum] of [['Mỗi người','6.000.000'],['Cả nhóm','1.500.000']]){
  await btn(budget,scope).click()
  await see(budget.locator('.tm-ticket-sum'),sum)
  assert.deepEqual(await cityTitle(p),['',''])
 }
 await btn(budget,'Điền điểm đến').click()
 assert.deepEqual(await cityTitle(p),[city,city])
 const title=row.width===390?'Nhật ký đầu năm':undefined
 if(title){
  await p.locator('.tm-voyage-settings>summary').click()
  await field(p,'title').fill(title)
 }
 const summary=budget.locator(':scope > summary')
 await summary.click()
 await phrase.fill('3 người, 2 triệu mỗi người, Hội An')
 const replace=btn(budget,'Đổi từ Đà Lạt sang Hội An')
 await replace.waitFor()
 await see(budget.locator('.tm-ticket-place'),other)
 await see(budget.locator('.tm-ticket-sum'),'6.000.000')
 const before=await cityTitle(p)
 assert.deepEqual(before,[city,title??city])
 await lab.shot(p,'saved-replace-'+row.width)
 await summary.click()
 assert.deepEqual(await cityTitle(p),before)
 await summary.click()
 await replace.click()
 row.Q51={before,after:await cityTitle(p)}
 assert.deepEqual(row.Q51.after,[other,title??other])
 assert.equal(row.creates,0)
}

export default async function savedFlow(lab){
 assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral')
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(lab.baseURL,'https://127.0.0.1:4173')
 lab.visitTime(clock)
 const rows=[],failures=[]
 for(const [width,height,account] of devices){
  const actor=await fixture(lab,account)
  const device={width,height,mobile:width<1024,clock}
  const row={width,height,clock,creates:0,writes:[],errors:[]}
  rows.push(row)
  const p=await lab.open(device)
  p.on('request',r=>{
   if(ifPost(r))row.creates++
   if(r.method()==='PUT'&&new URL(r.url()).pathname.startsWith('/v1/saved/'))
    row.writes.push([new URL(r.url()).pathname,r.postDataJSON().enabled])
  })
  try{
   await lab.login(p,account)
   async function attempt(label,run){
    try{await run()}
    catch(e){
     failures.push(e)
     row.errors.push({label,error:String(e.message).slice(0,600),page:new URL(p.url()).pathname,
      text:(await p.locator('main').first().innerText({timeout:1000}).catch(()=>'' )).slice(-650)})
     await lab.shot(p,'saved-fail-'+label+'-'+width)
    }
    await lab.save('saved-flow',rows)
   }
   await attempt('q27',()=>changeSample(p,lab,row))
   await attempt('q51',()=>changeSentence(p,lab,row))
   await attempt('e63',()=>changeSource(p,lab,row))
   let unchanged
   await attempt('e12-e17',async()=>{
    await selectPlaces(p,lab,row,actor)
    const title=await draft(p,lab,row)
    unchanged=await persist(p,lab,row,actor,title)
   })
   if((await actor.flags())[0])await attempt('e64',async()=>{
    await unsave(p,lab,row,actor,device,account)
    assert.deepEqual(row.writes,[[path(coffeeId),true],[path(coffeeId),false]])
    if(unchanged)await unchanged()
   })
  }finally{await p.context().close()}
 }
 if(failures.length)throw failures[0]
 for(const row of rows){
  assert(row.E64&&row.E17&&row.Q52)
  assert.equal(row.creates,1)
 }
 return rows.length
}
