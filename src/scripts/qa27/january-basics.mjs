import assert from 'node:assert/strict'
import {btn,see} from '../qa96/finance.mjs'
import {clock,openExpense,record,shared,trip} from './january.mjs'
import {sheet} from './expense-flow.mjs'

async function menu(p,lab,r){
 await p.goto('/community')
 const trigger=p.locator('[data-create-trigger]:visible').first()
 if(r.width>=1040){
  await btn(p,'Thu gọn thanh bên').click()
  const expand=btn(p,'Mở rộng thanh bên')
  await expand.waitFor()
  const labels=()=>p.locator('#tm-sections a').evaluateAll(links=>links.map(a=>a.getAttribute('aria-label')||a.innerText.trim()))
  const short=await labels()
  assert.equal(short.length,5)
  assert(short.every(Boolean))
  await expand.click()
  await btn(p,'Thu gọn thanh bên').waitFor()
  assert.deepEqual(await labels(),short)
  r.rail=short
 }
 await trigger.click()
 const panel=p.locator('#tm-create-actions')
 await panel.waitFor()
 const paths=await panel.locator('a').evaluateAll(a=>a.map(n=>n.getAttribute('href')))
 assert.deepEqual(paths,['/community?create=post','/community?create=story','/trips/new','/guides/new'])
 await p.keyboard.press('Escape')
 await panel.waitFor({state:'hidden'})
 assert.equal(await trigger.getAttribute('aria-expanded'),'false')
 r.destinations=paths.length
}
async function saved(p,lab,r){
 await p.goto('/saved')
 await btn(p,'Tạo bộ sưu tập').click()
 const field=p.getByRole('textbox',{name:'Tên bộ sưu tập'})
 const confirm=btn(p.getByRole('dialog'),'Tạo bộ sưu tập')
 await field.fill('Đà Lạt')
 assert(await confirm.isEnabled())
 await field.fill('   ')
 assert(await confirm.isDisabled())
 await p.keyboard.press('Escape')
 await field.waitFor({state:'hidden'})
 r.emptyCollection=true
}
async function dates(p,lab,r){
 await p.goto('/trips/new')
 const start=p.locator('[name=startDate]'),end=p.locator('[name=endDate]'),city=p.locator('input[name=destination]')
 const create=btn(p,'Tạo chuyến đi')
 let writes=0
 const count=q=>{if(q.url().endsWith('/v1/trips')&&q.method()==='POST')writes++}
 p.on('request',count)
 await city.waitFor()
 assert.equal(await city.inputValue(),'')
 await create.click()
 assert(await city.evaluate(n=>document.activeElement===n && n.validity.valueMissing))
 r.blank=true
 await city.fill('Đà Lạt')
 await start.fill('2027-01-02')
 await end.fill('2027-01-01')
 await end.evaluate(n=>n.addEventListener('invalid',e=>{
  setTimeout(()=>{n.dataset.handled=String(e.defaultPrevented)},0)
 },{once:true}))
 await create.click()
 const problem=await end.evaluate(n=>({focus:n===document.activeElement,range:n.validity.rangeUnderflow,reason:n.validationMessage}))
 assert(problem.focus&&problem.range&&problem.reason.trim().length)
 assert.match(problem.reason,/Chọn ngày kết thúc từ 02\/01\/2027 trở đi\./)
 const warning=p.locator('.tm-date-order')
 assert.equal(await warning.innerText(),problem.reason)
 assert.equal(await end.getAttribute('aria-describedby'),await warning.getAttribute('id'))
 assert.equal(await end.getAttribute('aria-invalid'),'true')
 await p.locator('input[name=endDate][data-handled=true]').waitFor({state:'attached'})
 await warning.scrollIntoViewIfNeeded()
 await lab.shot(p,'dates-vi-'+r.width)
 await end.fill('2027-01-02')
 await warning.waitFor({state:'hidden'})
 assert(await end.evaluate(n=>n.validity.valid&&n.validationMessage===''))
 r.invalid=problem
 r.periods=[]
 for(const [label,from,until] of [['Cuối tuần này','02','03'],['Cuối tuần tới','09','10'],['Cuối tuần này','02','03'],['3 ngày 2 đêm','02','04']]){
  await btn(p,label).click()
  const value=[await start.inputValue(),await end.inputValue()]
  assert.deepEqual(value,['2027-01-'+from,'2027-01-'+until])
  r.periods.push(value)
 }
 const toggle=p.getByRole('checkbox',{name:'Chưa chốt ngày'})
 await toggle.check()
 await start.waitFor({state:'hidden'})
 assert.equal(await end.count(),0)
 assert(await city.evaluate(n=>n.form.checkValidity()))
 await toggle.uncheck()
 await end.waitFor()
 assert.equal(await end.inputValue(),'2027-01-04')
 assert.equal(writes,0)
 p.off('request',count)
 r.undated=true
}
async function emptySearch(p,lab,r){
 await p.goto('/settings')
 await p.locator('select').filter({has:p.locator('option[value=en]')}).first().selectOption('en')
 await p.locator('html[lang=en]').waitFor()
 await p.goto('/trips/new')
 const end=p.locator('[name=endDate]')
 await p.locator('[name=startDate]').fill('2027-01-02')
 await end.fill('2027-01-01')
 const error=p.locator('.tm-date-order')
 await error.waitFor()
 r.dateEn=await error.innerText()
 assert.match(r.dateEn,/^Choose an end date on or after .+\.$/)
 assert.equal(await end.evaluate(n=>n.validationMessage),r.dateEn)
 await end.fill('2027-01-03')
 await error.waitFor({state:'hidden'})
 assert(await end.evaluate(n=>n.validity.valid))
 // Keep the number of empty post pages deterministic, leaving catalog search intact.
 await p.route('**/v1/community?*',route=>{
  const cursor=new URL(route.request().url()).searchParams.get('cursor')
  const page=Number(cursor?.slice(1)||1)
  return route.fulfill({json:{items:[],nextCursor:page<7?'p'+(page+1):null}})
 })
 await p.goto('/explore')
 const q=p.getByRole('searchbox')
 await q.fill('zzqaxy2910')
 await q.press('Enter')
 await see(p,/No posts about.*3 pages|Checked 3 pages/)
 await btn(p,'Find more posts').waitFor()
 r.en=await p.getByText(/No posts about.*3 pages|Checked 3 pages/).first().innerText()
 assert.equal(await q.inputValue(),'zzqaxy2910')
 await lab.shot(p,'empty-en-'+r.width)
}
async function account(p,lab,r){
 const t=await trip(lab,'Đổi tài khoản '+r.width,true)
 await openExpense(p,t)
 await p.route('**/expenses',q=>q.request().method()==='POST'?q.fulfill({status:503,json:{code:'authority-unavailable'}}):q.fallback())
 assert.equal(await record(p,'125k'),503)
 await sheet(p).getByRole('button',{name:'Kiểm tra & thử lại'}).waitFor()
 await p.keyboard.press('Escape')
 await sheet(p).waitFor({state:'hidden'})
 await p.unroute('**/expenses')
 await see(p,/Chờ xác nhận.*125\.000/)
 await p.goto('/settings')
 await btn(p,'Đăng xuất').click()
 await btn(p,'Đăng xuất').waitFor({state:'hidden'})
 await p.goto('/trips')
 await p.waitForURL(u=>u.pathname==='/auth')
 await lab.login(p,1)
 await openExpense(p,t)
 await p.reload()
 await see(p,'Đã chi chung')
 assert.equal(await p.locator('.tm-unconfirmed,[data-expense-id]').count(),0)
 assert.doesNotMatch(await p.locator('body').innerText(),/125\.000/)
 assert.deepEqual(await shared(t),{amounts:[],total:0})
 r.switched=true
}
export default async function basics(lab){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 const rows=[],failed=[]
 for(const [width,height] of [[390,844],[1536,699],[320,640]]){
  const p=await lab.open({width,height,mobile:width<768,clock})
  const row={width}
  rows.push(row)
  try{
   await lab.login(p,0)
   for(const job of [menu,saved,dates,account,emptySearch]){
    try{await job(p,lab,row)}
    catch(error){
     failed.push([width,job.name])
     console.error(width,job.name,error.stack?.slice(0,400))
     await lab.shot(p,'failure-'+job.name+'-'+width)
    }
    await lab.save('basics',rows)
   }
  }finally{await p.context().close()}
 }
 assert.deepEqual(failed,[])
}
