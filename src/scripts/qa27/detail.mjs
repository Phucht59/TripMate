import assert from 'node:assert/strict'
import {client,syncIndex} from '../qa96/client.mjs'
import {example} from '../qa96/guides.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {clock} from '../qa96/fixture.mjs'
import {settle} from '../qa96/layers.mjs'

async function run(lab,name,check){
 const rows=[]
 for(const [width,height] of [[320,700],[390,844],[1536,699],[768,1024]]){
  const p=await lab.open({width,height,mobile:width<900,clock})
  const r={width}
  rows.push(r)
  try{
   await lab.login(p,1)
   await check(p,r)
  }catch(e){await lab.shot(p,name+'-fail-'+width);throw e}
  finally{await lab.save(name,rows);await p.context().close()}
 }
 return rows
}
async function point(e){
 await e.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}))
 return e.evaluate(el=>{
  const {x,y,width:w,height:h}=el.getBoundingClientRect()
  return {y,focus:document.activeElement===el,hit:el.contains(document.elementFromPoint(x+w/2,y+h/2))}
 })
}
export async function guideBack(lab){
 const call=await client(lab,0)
 const {id}=await call('/v1/guides',{...example,operationId:lab.hash(lab.run+'-shelf').slice(0,20)})
 await syncIndex(lab,'guide_'+id)
 const rows=await run(lab,'guide-back',async(p,r)=>{
  await p.goto('/community')
  const item=p.locator('a.tm-guide-teaser[href="/guides/'+id+'"]').filter({visible:true}).first()
  await p.locator('.tm-feed [data-feed-id]').first().waitFor()
  if(r.width<1024)await p.locator('.tm-feed [data-feed-id]').nth(2).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await p.waitForLoadState('networkidle')
  r.shelf=await p.locator('.tm-guide-teaser').allTextContents()
  await item.waitFor()
  await p.waitForLoadState('networkidle')
  await settle(p)
  await point(item)
  await item.focus()
  await settle(p)
  const state=()=>item.evaluate(el=>{
   const {x,y,width:w,height:h}=el.getBoundingClientRect()
   return {y,x,focus:document.activeElement===el,active:document.activeElement.tagName,hit:el.contains(document.elementFromPoint(x+w/2,y+h/2))}
  })
  r.before=await state()
  await item.press('Enter')
  const report=p.getByRole('link',{name:'Báo cáo cẩm nang'})
  await report.waitFor()
  const body=await p.locator('main').innerText()
  r.facts=Object.fromEntries([example.title,'09:00','11:00','15:45','tuyến tàu',...example.itinerary[0].stops.map(s=>s.title)].map(s=>[s,body.includes(s)]))
  r.author=await p.locator('main a[href^="/u/"]').count()
  await lab.shot(p,'guide-detail-'+r.width)
  assert(Object.values(r.facts).every(Boolean),'title, activities, times and sailing advice')
  await report.click()
  await see(p,'Báo cáo vi phạm')
  const target=p.locator('input[name=targetId]')
  await target.waitFor()
  r.guide=await target.inputValue()===id
  r.type=await p.locator('select[name=type]').inputValue()
  r.field=await point(p.locator('textarea[name=reason]').last())
  r.button=await point(btn(p,'Gửi báo cáo'))
  await lab.shot(p,'report-'+r.width)
  await p.goBack()
  await report.waitFor()
  await btn(p.locator('main'),'Cộng đồng').click()
  await item.waitFor()
  await p.waitForLoadState('networkidle')
  await settle(p)
  r.after=await state()
  await lab.shot(p,'guide-back-'+r.width)
 })
 for(const r of rows){
  assert(r.guide&&r.type==='guide'&&r.field.hit&&r.button.hit)
  assert(r.after.focus&&r.after.hit)
  assert(Math.abs(r.before.y-r.after.y)<9)
 }
}
export async function clear(lab){
 const rows=await run(lab,'clear',async(p,r)=>{
  await p.goto('/explore')
  const q=p.getByRole('searchbox')
  r.results=[]
  for(const method of ['button','ctrl','keyboard']){
   await q.click()
   const items=p.locator('.tm-search-ideas button')
   await items.first().waitFor()
   await items.first().click()
   await see(p,'điểm có ghim')
   if(method==='button')await q.fill('')
   else if(method==='ctrl'){await q.press('Control+a');await q.press('Backspace')}
   else await q.press('Escape')
   await settle(p)
   r.results.push({method,focus:await q.evaluate(e=>e===document.activeElement),value:await q.inputValue(),count:await items.count()})
   await lab.shot(p,'clear-'+method+'-'+r.width)
   if(await q.inputValue())await q.fill('')
   await q.press('Tab')
  }
 })
 for(const r of rows)for(const v of r.results){
  assert.equal(v.value,'')
  assert(v.focus&&v.count===4)
 }
}

export async function credits(lab){
 const ref=lab.db.doc('beta2Posts/'+lab.f.photoPostId)
 const before=(await ref.get()).data()
 const title='Cửa Vạn và những dãy núi sau màn mưa'
 const source='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(title.replaceAll(' ','_'))+'_2025_008395.jpg'
 const license='https://creativecommons.org/licenses/by/4.0/'
 const credit=['Tác giả mẫu',title,source,'Làng chài',source.replace('8395','8396'),'WebP',license,'CC BY 4.0'].join(' · ')
 await ref.update({body:'Làng chài nhìn từ bến.\n\n📷 '+credit,visibility:'public'})
 try{
  const rows=await run(lab,'credit',async(p,r)=>{
   await p.goto('/posts/'+ref.id)
   await p.locator('.tm-post-menu>summary').first().click()
   await btn(p,'Chi tiết ảnh').click()
   const box=p.locator('dialog.tm-photo-details')
   await box.waitFor()
   await settle(p)
   r.text=await box.innerText()
   r.links=await box.locator('a').evaluateAll(es=>es.map(e=>e.getAttribute('href')))
   r.geometry=await box.evaluate(e=>({width:e.clientWidth,excess:e.scrollWidth-e.clientWidth,height:e.clientHeight}))
   await lab.shot(p,'credit-'+r.width)
  })
  for(const r of rows){
   assert(!r.text.includes('https:')&&r.text.includes('Tác giả mẫu')&&r.text.includes(title)&&r.text.includes('CC BY 4.0'))
   assert.equal(r.geometry.excess,0)
   assert.deepEqual([...r.links].sort(),(before.mediaIds.length===2?[source,license]:[source,source.replace('8395','8396'),license]).sort())
  }
 }finally{await ref.set(before)}
}
