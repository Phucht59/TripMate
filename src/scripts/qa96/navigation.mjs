import assert from 'node:assert/strict'
import {btn,sizes} from './finance.mjs'
const focus=el=>el.evaluate(e=>document.activeElement===e)
const region=p=>p.getByRole('region',{name:'Tạo nội dung'})
const paths=['/community?create=post','/community?create=story','/trips/new','/guides/new']
async function quick(p,lab,row){
 const trigger=btn(p,'Tạo'),menu=region(p),links=menu.getByRole('link')
 const mobile=row.width<1024
 row.menu=[]
 for(const method of (mobile?['tap','keys','outside']:['mouse','keys','outside'])){
  if(method==='keys'){await trigger.focus();await p.keyboard.press('Enter')}
  else if(mobile)await trigger.tap()
  else await trigger.click()
  await menu.waitFor()
  const result=await links.evaluateAll(ls=>ls.map(l=>[l.getAttribute('href'),l.offsetWidth,l.offsetHeight]))
  assert.deepEqual(result.map(r=>r[0]),paths)
  assert(result.every(x=>x[1]>=44&&x[2]>=44))
  if(method==='keys'){
   assert(await focus(links.first()))
   await p.keyboard.press('Tab')
   assert(await focus(links.nth(1)))
   await p.keyboard.press('Shift+Tab')
   assert(await focus(links.first()))
   await lab.shot(p,'menu-'+row.width)
  }
  if(method==='outside'){
   if(mobile)await p.touchscreen.tap(5,115)
   else await p.mouse.click(1370,115)
  }else await p.keyboard.press('Escape')
  await menu.waitFor({state:'hidden'})
  if(method==='keys')assert(await focus(trigger))
  assert.equal(new URL(p.url()).pathname,'/community')
  row.menu.push([method,result])
 }
}
export async function targets(p,selector){
 return p.locator(selector).evaluateAll(async ls=>{
  await document.fonts.ready
  await Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))
  return ls.filter(l=>l.getClientRects().length && getComputedStyle(l).visibility==='visible').map(l=>{
   // A short tablet sidebar can be scrolled. Measure each link inside the
   // sidebar after a real scroll, not against the hidden portion.
   const side=l.closest('.tm-topbar')
   if(side){
    const t=l.getBoundingClientRect(),b=side.getBoundingClientRect()
    if(t.bottom>b.bottom||t.top<b.top)side.scrollTop+=t.top-b.top-6
   }
   const {x,y,width,height}=l.getBoundingClientRect()
   const missed=[]
   for(let i=1;i<=9;i++)for(let j=1;j<=9;j++){
    const hit=document.elementFromPoint(x+width*i/10,y+height*j/10)
    if(!l.contains(hit))missed.push([i,j,hit?.closest('a,button')?.getAttribute('aria-label')??hit?.tagName])
   }
   return {name:l.getAttribute('aria-label')||l.innerText,active:l.ariaCurrent==='page',x,y,width,height,missed}
  })
 })
}
async function adapt(p,lab,row){
 const cdp=await p.context().newCDPSession(p)
 const w=row.width,h=row.height
 row.adapt=[]
 for(const [x,y,top,bottom,side,keyboard,font] of [[w,h,0,0,0,false,100],[w,h,25,34,0,false,125],[h,w,0,18,36,false,100],[h,Math.round(w*.68),0,0,36,true,100],[w,Math.round(h*.57),25,0,0,true,100]]){
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,bottom,left:side,right:side}})
  if(keyboard){
   await p.goto('/inbox')
   await p.getByRole('searchbox',{name:'Tìm hội thoại'}).focus()
  }
  await p.setViewportSize({width:x,height:y})
  await p.evaluate(font=>document.documentElement.style.fontSize=font+'%',font)
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const result=await targets(p,'.tm-mobile-bottom nav a,.tm-mobile-bottom button[data-create-trigger],.tm-mobile-utility nav a,.tm-mobile-utility nav button,.tm-topbar .tm-nav-link')
  row.adapt.push({x,y,top,bottom,side,keyboard,font,result})
  if(!keyboard&&x<1024){
   assert.deepEqual(result.filter(r=>r.active).map(r=>r.name),['Cộng đồng'])
   for(const name of ['Cộng đồng','Khám phá','Chuyến đi','Hồ sơ','Tạo','Thông báo','Tin nhắn'])assert(result.some(r=>r.name===name),name)
  }
  await lab.shot(p,'nav-'+w+'-'+row.adapt.length)
  if(keyboard){
   const field=p.getByRole('searchbox',{name:'Tìm hội thoại'})
   assert(await focus(field))
   const input=await field.boundingBox()
   assert(input&&input.y>=top&&input.y+input.height<=y-bottom)
   const dock=p.locator('.tm-mobile-bottom').first()
   if(x<1024){
    if(await dock.isVisible())assert((await dock.boundingBox()).y>=input.y+input.height)
    await field.blur()
    await dock.waitFor()
   }
  }
  assert.equal(await p.evaluate(()=>innerWidth),x)
 }
}
export default async function check(lab,widths=[1536,320,390,768]){
 const rows=[]
 for(const [width,height] of sizes.filter(([width])=>widths.includes(width))){
  const p=await lab.open({width,height,mobile:width<1024})
  const row={width,height}
  rows.push(row)
  try{
   await lab.login(p,0)
   await p.goto('/community')
   await p.locator('.tm-feed [data-feed-id]').first().waitFor()
   await quick(p,lab,row)
   if(width<1024)await adapt(p,lab,row)
  }catch(e){await lab.shot(p,'error');throw e}
  finally{await lab.save('navigation',rows);await p.context().close()}
 }
 const bad=rows.flatMap(r=>r.adapt??[]).flatMap(({result,x,y,top,bottom,side})=>result.filter(t=>t.width<43.9||t.height<43.9||!t.name||t.x<side-.5||t.y<top-.5||t.x+t.width>x-side+.5||t.y+t.height>y-bottom+.5||t.missed.some(([i,j])=>![1,9].includes(i)||![1,9].includes(j))).map(t=>[x,y,t.name,t.x,t.y,t.width,t.height,t.missed.length]))
 await lab.save('failed-targets',bad)
 assert.equal(bad.length,0,JSON.stringify(bad.slice(0,5)))
 return rows.map(r=>r.width)
}
