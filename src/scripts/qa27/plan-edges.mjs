import assert from 'node:assert/strict'
import {client} from '../qa96/client.mjs'
import {clock,generate} from '../qa96/fixture.mjs'
import {btn,see,textBox} from '../qa96/finance.mjs'
import {cafes,settle} from '../qa96/layers.mjs'
import {routes,openOptimize,close} from '../qa96/travel.mjs'

const coffee='Cà phê Tùng',lake='Hồ Xuân Hương'
const coffeeId='vn-ca-phe-tung',lakeId='da-lat'
const source='https://dalat.vn/vi/caphetungdl'
const actor=6
const title=p=>textBox(p,'Hoạt động')
const time=p=>textBox(p,'Giờ bắt đầu')
const endpoint=trip=>'/v1/trips/'+trip.id+'/apply'
const sorted=stops=>stops.map(s=>[s.time,s.title,s.placeId,s.id]).sort(([a],[b])=>a.localeCompare(b))
const views=[[320,700],[390,844],[1536,699]]

async function save(p,trip,label){
 const [response]=await Promise.all([p.waitForResponse(res=>res.request().method()==='POST'&&
  new URL(res.url()).pathname===endpoint(trip)),btn(p,label).click()])
 assert.equal(response.status(),200)
 await title(p).waitFor({state:'hidden'})
 const body=response.request().postDataJSON()
 assert.equal(body.action,'save-stop')
 return body
}

async function advice(parent,outside,selector='.tm-visit-advice'){
 const block=parent.locator(selector)
 await block.waitFor()
 const text=await block.innerText()
 assert.match(text,/07:00\s*–\s*22:00/)
 assert.equal(text.includes('Ngoài giờ niêm yết'),outside)
 assert(text.includes('30/12/2026'))
 assert.equal(await block.locator('a[href="'+source+'"]').count(),1)
 return text
}

async function overnight(p,lab,trip,row){
 const previous=await trip.read()
 const tung=previous.activities.find(a=>a.placeId===coffeeId)
 await p.goto(trip.url)
 await btn(p,/Chi tiết 09:15/).click()
 await time(p).fill('06:15')
 row.beforeOpening=await advice(p,true)
 assert(await btn(p,'Lưu thay đổi').isEnabled())
 await time(p).fill('10:15')
 const override=btn(p,'Vẫn lưu lịch trùng')
 await override.waitFor()
 assert.equal(await btn(p,'Lưu thay đổi').count(),0)
 row.overlap=await p.locator('.tm-overlap').innerText()
 assert.match(row.overlap,/Trùng giờ · 45 phút/)
 assert(row.overlap.includes('10:30 '+lake))
 await lab.shot(p,'edge-overlap-'+row.width)
 await time(p).fill('23:45')
 await override.waitFor({state:'hidden'})
 const notice=p.locator('.tm-overnight')
 await see(notice,'00:45')
 assert((await notice.innerText()).includes('Sang ngày sau'))
 await advice(p,true)
 assert.deepEqual(await trip.read(),previous)
 assert.equal(row.writes.length,0)
 await notice.scrollIntoViewIfNeeded()
 await lab.shot(p,'edge-midnight-'+row.width)
 const command=await save(p,trip,'Lưu thay đổi')
 assert.equal(command.stopId,tung.id)
 assert.equal(command.fields.date,tung.date)
 assert.equal(command.fields.placeId,tung.placeId)
 const after=await trip.read()
 assert.equal(after.revision,2)
 assert.equal(after.activities.length,2)
 const moved=after.activities.find(s=>s.id===tung.id)
 assert.deepEqual([moved.time,moved.date,moved.visit.minutes],['23:45',tung.date,60])
 assert.deepEqual(after.activities.find(s=>s.placeId===lakeId),previous.activities.find(s=>s.placeId===lakeId))
 await p.reload()
 await btn(p,/Chi tiết 23:45/).click()
 row.E33={time:await time(p).inputValue(),next:await notice.innerText(),day:moved.date}
 assert.equal(row.E33.time,'23:45')
 assert.match(row.E33.next,/00:45/)
 assert.deepEqual(row.writes,['save-stop'])
}

async function repeatVisit(p,lab,trip,row,api){
 const initial=await trip.read()
 const custom='Gặp bạn bên cửa sổ'
 const visits=sorted(initial.activities)
 await p.goto(trip.url)
 const add=btn(p,'Thêm hoạt động')
 const submit=btn(p,'Thêm vào lịch')
 const consent=p.getByRole('checkbox',{name:'Thêm lần ghé khác'})
 row.E38=[]
 for(const [placeId,name,start,caption] of [[coffeeId,coffee,'19:00',custom],[lakeId,lake,'21:00',lake]]){
  await add.click()
  if(placeId===coffeeId){
   await title(p).fill('   ')
   assert(await submit.isDisabled())
   await title(p).fill(caption)
  }
  await time(p).fill(start)
  await p.locator('details.tm-stop-field>summary').filter({hasText:'Địa điểm'}).click()
  const saved=p.locator('details.tm-saved-stops')
  await saved.locator('summary').click()
  await btn(saved,name+' · Đà Lạt').click()
  assert.equal(await title(p).inputValue(),caption)
  assert.equal(await time(p).inputValue(),start)
  const original=initial.activities.find(a=>a.placeId===placeId)
  const link=p.locator('.tm-existing-visits a')
  assert.equal(await link.getAttribute('href'),trip.url+'?stop='+original.id)
  const previous=await link.innerText()
  assert(previous.includes(original.title)&&previous.includes(original.time))
  assert(!await consent.isChecked())
  assert(await submit.isDisabled())
  await consent.check()
  assert(await submit.isEnabled())
  await consent.uncheck()
  assert(await submit.isDisabled())
  await p.locator('form.tm-activity-note').evaluate(el=>el.requestSubmit())
  await settle(p)
  assert.equal(row.writes.length,row.E38.length)
  const before=await trip.read()
  assert.equal(before.revision,1+row.E38.length)
  assert.deepEqual(sorted(before.activities),visits)
  await lab.shot(p,'edge-repeat-'+placeId+'-'+row.width)
  await consent.check()
  const body=await save(p,trip,'Thêm vào lịch')
  assert.equal(body.repeatOf,original.id)
  assert.notEqual(body.stopId,original.id)
  assert.equal(body.fields.placeId,placeId)
  const replies=await Promise.all([api(endpoint(trip),body),api(endpoint(trip),body)])
  const revision=before.revision+1
  assert.deepEqual(replies.map(r=>r.revision),[revision,revision])
  const rejected=await api(endpoint(trip),{...body,operationId:lab.hash(body.operationId+'/new').slice(0,20),
   baseRevision:revision,stopId:lab.hash(body.stopId+'/new').slice(0,32),repeatOf:undefined},'POST',409)
  assert.equal(rejected.code,'conflict')
  visits.push([start,caption,placeId,body.stopId])
  const stored=await trip.read()
  assert.equal(stored.revision,revision)
  assert.deepEqual(sorted(stored.activities),visits)
  assert.equal(new Set(stored.activities.map(a=>a.id)).size,visits.length)
  row.E38.push({previous,start,caption,placeId,revision,replays:replies.length,withoutConsent:rejected.code})
 }
 await p.reload()
 for(const [at,name] of visits)await btn(p,new RegExp('Chi tiết '+at+'.*'+name)).waitFor()
 const peer=await client(lab,1)
 assert.deepEqual(sorted((await peer('/v1/trips/'+trip.id)).activities),visits)
 assert.deepEqual(row.writes,['save-stop','save-stop'])
 await lab.shot(p,'edge-four-'+row.width)
}

async function openingHours(p,lab,trip,row){
 // Venue detail and comparison use arrival. The planner uses the full stay.
 await p.goto('/places/'+coffeeId)
 await btn(p,'Trước khi đi').click()
 row.Q74={venue:await advice(p,false,'.tm-cafe-facts'),comparison:[],delay:[]}
 await p.goto('/explore')
 const search=p.getByRole('searchbox')
 await search.fill('cà phê Đà Lạt dưới 50k')
 await search.press('Enter')
 await p.locator('.tm-category-results>section>.tm-category-venues .tm-venue-price').nth(1).waitFor()
 await btn(p,'So sánh').click()
 await cafes(p)
 const compare=p.getByRole('dialog')
 const venue=compare.getByRole('region',{name:coffee})
 for(const at of ['06:15','07:00','21:59','22:00']){
  const closed=at<'07:00'||at>='22:00'
  await compare.locator('input[type=time]').fill(at)
  await see(venue,closed?'Ngoài giờ niêm yết':'Trong giờ niêm yết')
  await advice(venue,closed,'.tm-cafe-facts')
  row.Q74.comparison.push({at,closed})
 }
 await p.keyboard.press('Escape')
 await compare.waitFor({state:'hidden'})
 const before=await trip.read()
 await p.goto(trip.url)
 const optimize=await openOptimize(p)
 await see(optimize,'Giữ lịch hiện tại')
 const steps=optimize.locator('ol>li')
 assert.equal(await steps.count(),2)
 assert.equal(await btn(optimize,'Áp dụng lịch').count(),0)
 row.Q75=await steps.allInnerTexts()
 assert(row.Q75[0].includes(lake)&&row.Q75[1].includes(coffee))
 row.Q74.optimizer=await advice(optimize,false)
 await close(optimize)
 assert.deepEqual(await trip.read(),before)
 const tools=btn(p,'Điều chỉnh ngày')
 if(await tools.getAttribute('aria-expanded')!=='true')await tools.click()
 await btn(p,'Báo trễ giờ').click()
 const delay=p.getByRole('dialog',{name:'Tính lại khi trễ'})
 await delay.locator('[name=delayTravel]').fill('5')
 for(const [late,arrival,closed] of [[715,'21:00',false],[716,'21:01',true],[45,'09:50',false]]){
  await delay.locator('[name=lateMinutes]').fill(String(late))
  await see(delay,coffee+' · '+arrival)
  const message=await advice(delay,closed)
  assert.equal(await delay.locator('a[href="/places/'+coffeeId+'"]').count(),1)
  row.Q74.delay.push({late,arrival,message})
  if(closed){
   await delay.locator('.tm-visit-advice').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
   await lab.shot(p,'edge-delay-hours-'+row.width)
  }
 }
 await btn(delay,'Giữ lịch cũ').click()
 await delay.waitFor({state:'hidden'})
 assert.deepEqual(await trip.read(),before)
 assert.equal((await trip.root.collection('audit').get()).size,0)
 assert.deepEqual(row.writes,[])
}

export default async function planEdges(lab){
 assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral')
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 lab.visitTime(clock)
 const api=await client(lab,actor)
 // Use an extra local owner; generate() assigns its first account to OWNER.
 const local={...lab,f:{...lab.f,accounts:[lab.f.accounts[actor],...lab.f.accounts.slice(1,3)]}}
 for(const id of [coffeeId,lakeId])await api('/v1/saved/place/'+id,{enabled:true},'PUT')
 const rows=[],errors=[]
 for(const [width,height] of views){
  const p=await lab.open({width,height,mobile:width<1024,clock})
  try{
   await routes(p)
   await lab.login(p,actor)
   for(const run of [overnight,repeatVisit,openingHours]){
    const row={width,height,test:run.name,writes:[]}
    rows.push(row)
    const trip=await generate(local,lab.run+run.name+width,run===openingHours?{}:{first:{time:'10:30'}})
    const observe=r=>{
     if(r.method()==='POST'&&new URL(r.url()).pathname===endpoint(trip))row.writes.push(r.postDataJSON().action)
    }
    p.on('request',observe)
    try{await run(p,lab,trip,row,api)}
    catch(e){
     errors.push(e)
     row.error=String(e.message).slice(0,540)
     row.text=(await p.locator('body').innerText()).slice(-620)
     await lab.shot(p,'edge-fail-'+run.name+'-'+width)
    }finally{p.off('request',observe)}
    await lab.save('plan-edges',rows)
   }
  }finally{await p.context().close()}
 }
 if(errors.length)throw errors[0]
 return rows.length
}
