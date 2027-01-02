import assert from 'node:assert/strict'
import {clock} from '../qa96/fixture.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
import {scan} from './touch.mjs'

const marker='Cả nhà đi VinWonders Phú Quốc'
async function destination(p,lab,width){
 const r={}
 await p.goto('/explore')
 const q=p.getByRole('searchbox')
 await q.fill('VinWonders')
 await q.press('Enter')
 const target=p.getByRole('link',{name:/Cả nhà đi VinWonders/}).first()
 await target.waitFor()
 await settle(p)
 await target.click()
 await see(p.locator('.tm-note-detail'),'Bản đồ và nguồn')
 assert((await p.locator('.tm-note-detail .tm-approximate').textContent()).includes('Chưa có vị trí chính xác'))
 await p.waitForLoadState('networkidle')
 await settle(p)
 r.title=await p.locator('main h1').first().innerText()
 r.parent=await p.locator('.tm-place-hero').isVisible()
 r.check=await p.locator('.tm-place-stamp-slot').isVisible()
 r.note=await p.locator('.tm-note-detail :is(h1,h3)').first().innerText()
 r.touch=await scan(p)
 await lab.shot(p,'idea-'+width)
 await p.goBack()
 await target.waitFor()
 await settle(p)
 r.back={focus:await target.evaluate(el=>el===document.activeElement),value:await q.inputValue()}
 await q.fill('Mưa ở Hội An')
 await q.press('Enter')
 await p.locator('.tm-sample-open').first().click()
 const d=p.getByRole('dialog')
 await d.locator('.tm-sample-times').waitFor()
 r.rain=await d.innerText()
 await lab.shot(p,'rain-'+width)
 await p.keyboard.press('Escape')
 await d.waitFor({state:'hidden'})
 await q.fill('Hội An 1 ngày')
 await q.press('Enter')
 await btn(p,/Một vòng phố Hội/).click()
 await d.locator('.tm-sample-times').waitFor()
 r.walk=await d.innerText()
 await lab.shot(p,'walk-'+width)
 return r
}

export default async function ideas(lab){
 const all=[]
 for(const [width,height] of [[320,700],[1366,768],[390,844],[1536,699]]){
  const p=await lab.open({width,height,mobile:width<1024,clock})
  try{
   await lab.login(p,0)
   const r=await destination(p,lab,width)
   all.push({width,...r})
   await lab.save('ideas',all)
  }catch(e){await lab.shot(p,'ideas-fail-'+width);throw e}
  finally{await p.context().close()}
 }
 for(const row of all){
  assert.equal(row.title,marker)
  assert.equal(row.note,marker)
  assert(!row.parent&&!row.check)
  assert.equal(row.back.value,'VinWonders')
  assert.doesNotMatch(row.rain,/Một buổi/)
  assert.match(row.rain,/10:30.*15:00/)
  assert.match(row.walk,/10:45.*15:30/)
 }
}

export async function position(lab,target){
 const rows=[]
 const name=target?'kayak':'position'
 for(const [width,height] of [[320,700],[390,844],[1366,768]]){
  const p=await lab.open({width,height,mobile:width<1024,clock})
  try{
   await lab.login(p,0)
   await p.goto('/explore')
   const cards=p.locator('main [data-result]')
   const more=btn(p,'Xem thêm gợi ý')
   await cards.first().waitFor()
   const list=()=>cards.evaluateAll(es=>es.map(e=>e.dataset.result))
   const row={width,orders:[],opened:[]}
   rows.push(row)
   for(let i=0;i<3;i++){
    if(i)await more.click()
    await cards.nth((i+1)*12-1).waitFor()
    await settle(p)
    row.orders.push(await list())
   }
   const card=target?cards.filter({hasText:target}):cards.nth(26)
   if(target){
    assert.equal(await card.count(),1,target)
    row.ordinal=row.orders[2].indexOf(await card.getAttribute('data-result'))+1
    row.title=target
    assert.equal(await card.getAttribute('data-result'),'place-ha-long__tren-vinh')
   }
   const a=card.locator('a[href]').first()
   const measure=async()=>card.evaluate((e,target)=>{
    const a=e.querySelector('a[href]'),r=a.getBoundingClientRect()
    const heading=target&&[...a.querySelectorAll('strong')].find(s=>s.textContent.trim()===target&&s.getClientRects().length)
    if(target&&!heading)throw Error('Missing title '+target)
    return {id:e.dataset.result,y:e.getBoundingClientRect().top,titleY:heading?heading.getBoundingClientRect().top:undefined,focus:a===document.activeElement,hit:a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}
   },target)
   for(const method of target?['locator',width<1024?'touch':'mouse']:['locator'])for(const how of ['back','button']){
    await card.evaluate(e=>scrollBy({top:e.getBoundingClientRect().top-188,behavior:'instant'}))
    await settle(p)
    const before=await measure()
    if(!before.hit)await a.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
    await settle(p)
    const state={method,how,before:await measure(),href:await a.getAttribute('href')}
    row.opened.push(state)
    const prefix=target?'kayak-'+method:'explore'
    await lab.shot(p,prefix+'-before-'+width+'-'+how)
    if(target){
     await a.evaluate((link,target)=>{
      window.__kayakTrace=[]
      for(const type of ['pointerdown','click'])link.addEventListener(type,()=>{
       const title=[...link.querySelectorAll('strong')].find(s=>s.textContent.trim()===target&&s.getClientRects().length)
       window.__kayakTrace.push({type,scrollY,titleY:title.getBoundingClientRect().top,y:link.closest('[data-result]').getBoundingClientRect().top})
      },{capture:true,once:true})
     },target)
    }
    if(method==='locator')await a.click()
    else{
     assert(state.before.hit)
     const box=await a.boundingBox()
     const xy=[box.x+box.width/2,box.y+box.height/2]
     if(method==='touch')await p.touchscreen.tap(...xy)
     else await p.mouse.click(...xy)
    }
    await p.waitForURL(u=>u.pathname!=='/explore')
    if(target)state.trace=await p.evaluate(()=>window.__kayakTrace)
    await p.waitForLoadState('networkidle')
    const back=btn(p,/^(Quay lại |Về )?Khám phá$/)
    if(how==='button')await back.click()
    else {state.browserBack=true;await p.goBack()}
    await cards.nth(35).waitFor()
    await p.waitForLoadState('networkidle')
    await settle(p)
    state.after=await measure()
    state.orders=await list()
    await lab.shot(p,prefix+'-after-'+width+'-'+how)
    await lab.save(name,rows)
   }
  }catch(e){await lab.save(name,rows);await lab.shot(p,name+'-fail-'+width);throw e}
  finally{await p.context().close()}
 }
 for(const r of rows){
  const full=r.orders[2]
  const size=r.orders[0].length
  assert([12,20].includes(size))
  assert.equal(new Set(full).size,size*3)
  for(const [i,list] of r.orders.entries())assert.deepEqual(list,full.slice(0,(i+1)*size))
  for(const v of r.opened){
   assert.deepEqual(v.orders,full)
   assert(v.after.focus&&v.after.hit)
   assert(Math.abs(v.after.y-v.before.y)<=8)
   if(target){
    assert(v.before.hit&&v.before.titleY>0)
    assert.equal(v.before.id,v.after.id)
    assert.deepEqual(v.trace.map(t=>t.type),['pointerdown','click'])
    assert(v.trace.every(t=>Math.abs(t.titleY-v.after.titleY)<=4))
    if(v.method!=='locator')assert(Math.abs(v.after.titleY-v.before.titleY)<=4)
   }
  }
 }
}
