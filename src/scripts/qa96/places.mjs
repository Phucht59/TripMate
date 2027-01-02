import assert from 'node:assert/strict'
import {btn,see,sizes} from './finance.mjs'
import {routes} from './b02-trial.mjs'

const url=([place,note])=>'/places/'+place+'?note='+note
const [vin,cafe,boat]=routes
const clock='2026-12-31T08:00:00+07:00'
async function measure(p,stress=false){
 return p.evaluate(async stress=>{
  await document.fonts.ready
  const rail=document.querySelector('.tm-note-rail')
  const nodes=[...rail.querySelectorAll('button')]
  if(stress){
   for(const [i,button] of nodes.slice(0,2).entries()){
    button.querySelector('[aria-hidden]').textContent=i?'10':'09'
    button.querySelector('.tm-note-name').textContent='Dạo một vòng quanh thị trấn lúc chiều muộn cùng gia đình và những người bạn'
   }
  }
  return nodes.map(el=>{
   const index=el.querySelector('[aria-hidden]')
   const text=el.querySelector('.tm-note-name')
   const a=index.getBoundingClientRect(),b=text.getBoundingClientRect()
   const range=document.createRange()
   range.selectNodeContents(index)
   return {index:index.textContent,lines:range.getClientRects().length,gap:b.left-a.right,
    height:b.height,excess:Math.max(0,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight)}
  })
 },stress)
}
export async function views(lab){
 const reports=[]
 for(const [width,height] of sizes){
  const p=await lab.open({width,height,mobile:width<900,scheme:width===768 || width%2?'light':'dark',motion:width===320?'reduce':'no-preference',clock})
  try{
   await lab.login(p,0)
   if(width===767)await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize='125%'}))
   for(const row of routes){
    await p.goto(url(row))
    await p.locator('.tm-note-detail :is(h1,h3)').getByText(row[2],{exact:true}).waitFor()
    const summary=p.locator('.tm-related-place summary')
    assert((await summary.textContent()).includes(row[3]))
    assert.equal(await btn(p,'Thêm '+row[3]).isVisible(),false)
    const note=p.locator('.tm-note-detail')
    assert((await note.locator('.tm-note-reference .tm-approximate').textContent()).includes('Chưa có vị trí chính xác'))
    if(row===vin){
     await lab.shot(p,'vin-'+width)
     const regular=await measure(p)
     const long=await measure(p,true)
     await lab.shot(p,'rail-'+width)
     const delta=await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth))
     reports.push({width,height,regular,long,delta})
     await lab.save('rails',reports)
     assert(regular.concat(long).every(r=>r.lines===1 && r.gap>=0 && r.excess<=1))
     assert(delta<=1)
     await btn(note,/Thêm ý tưởng ·/).click()
     const dialog=p.getByRole('dialog')
     assert((await dialog.innerText()).includes(row[2]))
     await btn(dialog,'Đóng').click()
     await dialog.waitFor({state:'hidden'})
    }
    await summary.focus()
    await p.keyboard.press('Enter')
    await btn(p,'Thêm '+row[3]).click()
    assert((await p.getByRole('dialog').innerText()).includes(row[3]))
    await btn(p.getByRole('dialog'),'Đóng').click()
    await p.getByRole('dialog').waitFor({state:'hidden'})
   }
  }finally{await p.context().close()}
 }
 return reports.map(r=>r.width)
}

export async function createBoth(lab){
 const p=await lab.open({clock})
 const trips=[],requests=[]
 try{
  await lab.login(p,0)
  p.on('request',request=>{
   if(request.method()!=='POST'||!request.url().includes('/v1/trips'))return
   const body=request.postDataJSON()
   const data=JSON.stringify(body)
   requests.push({hasIdea:data.includes(vin[2]),hasPlace:data.includes('"bai-sao"'),hasSource:data.includes('"gia-dinh"'),fields:Object.keys(body)})
  })
  for(const idea of [true,false]){
   await p.goto('/explore')
   const search=p.getByRole('searchbox')
   await search.fill('VinWonders')
   await search.press('Enter')
   await p.getByRole('link',{name:/Cả nhà đi VinWonders/}).first().click()
   await p.locator('.tm-related-place').waitFor({state:'attached'})
   if(!idea)await p.locator('.tm-related-place summary').click()
   await btn(p,idea?/Thêm ý tưởng · Cả nhà/:/^Thêm Bãi Sao$/).click()
   const dialog=p.getByRole('dialog')
   await see(dialog,idea?vin[2]:vin[3])
   await lab.shot(p,idea?'idea-preview':'place-preview')
   await dialog.getByRole('link',{name:/Tạo chuyến đi với/}).click()
   if(idea)await see(p,'Chưa xác minh vị trí')
   else await btn(p,'Cuối tuần tới').click()
   await btn(p,'Tạo chuyến đi').click()
   await p.waitForURL(/planner/)
   await p.reload()
   await see(p,idea?vin[2]:vin[3])
   await lab.shot(p,idea?'idea-trip':'place-trip')
   const id=new URL(p.url()).pathname.split('/')[2]
   const plan=await lab.db.doc('beta2Trips/'+id+'/plans/current').get()
   const items=plan.get('activities')
   assert.equal(items.length,1)
   const {id:stop,...item}=items[0]
   trips.push({idea,key:lab.hash(id).slice(0,9),item})
   assert.equal(item.title,idea?vin[2]:vin[3])
   assert.equal(item.placeId,idea?null:vin[0])
   if(idea){
    assert.deepEqual(item.editorial,{place:vin[0],note:vin[1],choice:'general'})
    assert(!item.coordinates&&!item.pin&&!item.latitude&&!item.longitude)
   }else assert(!item.editorial)
  }
  assert.notEqual(trips[0].key,trips[1].key)
  return trips.map(r=>r.item.title)
 }finally{
  await lab.save('two-targets',{trips,requests})
  await p.context().close()
 }
}

export async function loadAll(p){
 const more=btn(p,'Xem thêm gợi ý')
 await btn(p,/Vì sao thấy/).waitFor()
 const list=p.locator('button[aria-label^="Vì sao thấy"]')
 const counts=new Set()
 while(await more.isVisible()){
  const before=await list.count()
  assert(!counts.has(before),'pagination repeated')
  counts.add(before)
  await more.click()
  await p.waitForFunction(n=>document.querySelectorAll('button[aria-label^="Vì sao thấy"]').length>n ||
    !Array.from(document.querySelectorAll('button')).some(el=>el.textContent.includes('Xem thêm gợi ý')),before)
  await p.getByText('Đang tải…',{exact:true}).first().waitFor({state:'hidden'})
 }
 return p.locator('a[href^="/places/"]').evaluateAll(els=>els.map(a=>a.getAttribute('href')).sort())
}
export async function hide(lab){
 const p=await lab.open({clock}),peer=await lab.open({clock,width:390,height:844,mobile:true})
 const results=[]
 const profile=async i=>{
  const id=(await lab.auth.getUserByEmail(lab.f.accounts[i])).uid
  return (await lab.db.doc('beta2Accounts/'+id+'/settings/discovery').get()).data()?.dismissed??[]
 }
 const committed=()=>p.waitForResponse(r=>r.url().endsWith('/v1/account/discovery')&&r.request().method()==='PUT'&&r.status()===200)
 try{
  await lab.login(p,0)
  await lab.login(peer,1)
  assert.deepEqual(await profile(0),[])
  const other=await profile(1)
  await p.goto('/explore')
  await peer.goto('/explore')
  const control=await loadAll(peer)
  let before=await loadAll(p)
  for(const row of [cafe,boat,vin]){
   const why=()=>btn(p,'Vì sao thấy gợi ý này? · '+row[2])
   const related='/places/'+row[0]
   assert(before.includes(url(row)))
   for(const type of ['idea','place']){
    await why().click()
    const dialog=p.getByRole('dialog')
    const text=await dialog.innerText()
    assert(text.includes(row[2]) && text.includes(row[3]))
    if(type==='idea')await lab.shot(p,'hide-'+row[0])
    const response=committed()
    await btn(dialog,type==='idea'?/Ẩn ý tưởng/:/Ẩn địa điểm/).click()
    await response
    await dialog.waitFor({state:'hidden'})
    await p.reload()
    const after=await loadAll(p)
    const dismissed=await profile(0)
    const pick=type==='idea'?'place:'+row[0]+'__'+row[1]:'place:'+row[0]
    const isFamily=href=>href===related||href.startsWith(related+'?note=')
    const filtered=before.filter(isFamily)
    results.push({type,pick,dismissed,before:filtered,after:after.filter(isFamily)})
    await lab.save('hide',results)
    assert.deepEqual(dismissed,[pick])
    assert(!after.includes(url(row)))
    if(type==='place')assert(!after.some(isFamily))
    else assert(filtered.every(h=>h===url(row)||after.includes(h)))
    assert.deepEqual(await profile(1),other)
    await peer.reload()
    const independent=await loadAll(peer)
    assert.equal(independent.includes(url(row)),control.includes(url(row)))
    await btn(p,'Xem tất cả bộ lọc').click()
    const summary=p.locator('summary').filter({hasText:'Vì sao có'})
    if(!await btn(p,/Hiện lại ý tưởng/).isVisible())await summary.click()
    await btn(p,/Hiện lại ý tưởng.*1/).click()
    const undo=committed()
    await btn(p,'Lưu lựa chọn').click()
    await undo
    await btn(p,'Xem kết quả').click()
    await p.reload()
    before=await loadAll(p)
    assert.deepEqual(await profile(0),[])
    assert(before.includes(url(row)))
    results.at(-1).restored=true
   }
  }
  return results.length
 }finally{
  await lab.save('hide',results)
  await Promise.all([p.context().close(),peer.context().close()])
 }
}

export default async function places(lab){
 await createBoth(lab)
 await views(lab)
 await hide(lab)
}
