import assert from 'node:assert/strict'
import {settle} from '../qa96/layers.mjs'
import {generate} from '../qa96/fixture.mjs'
import {clock} from './january.mjs'
import {btn} from '../qa96/finance.mjs'

// Confirm that the painted button, including its icon, owns its centre point.
// A visible bounding box alone does not catch the dock covering the trip action.
async function targets(p,selector){
 return p.locator(selector).evaluateAll(nodes=>nodes.map(node=>{
  const {width:w,height:h,x,y}=node.getBoundingClientRect()
  const icon=node.querySelector('svg.lucide')?.getBoundingClientRect()
  return {name:node.getAttribute('aria-label'),w,h,x,y,
   offset:icon?Math.round((icon.x+icon.width/2-(x+w/2))*10)/10:null,
   hit:node.contains(document.elementFromPoint(x+w/2,y+h/2))}
 }).filter(x=>x.w && x.h))
}
async function pressAndSlide(p){
 const nav=p.locator('.tm-mobile-bottom nav')
 const links=nav.locator('a')
 const point=async i=>{
  const {x,y,width,height}=await links.nth(i).boundingBox()
  return {x:x+width/2,y:y+height/2}
 }
 const first=await point(1),last=await point(3)
 await p.mouse.click(first.x,first.y)
 await p.mouse.move(first.x,first.y)
 await p.mouse.down({clickCount:2})
 try{
  await p.mouse.move(last.x,last.y,{steps:6})
  await p.waitForFunction(()=>document.querySelector('.tm-mobile-bottom nav[data-tracking] a[data-lens]'))
  const visible=await links.evaluateAll(els=>els.every(e=>{
   const svg=e.querySelector('svg')
   const box=e.getBoundingClientRect()
   return svg.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) &&
    e.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))
  }))
  assert(visible,'The lens must never cover an icon')
  await p.mouse.move(last.x,last.y-52)
 }finally{await p.mouse.up({clickCount:2})}
 await p.waitForFunction(()=>!document.querySelector('.tm-mobile-bottom :is([data-tracking],[data-lens])'))
 assert.equal(new URL(p.url()).pathname,'/explore')
 // A cancelled gesture must leave the next genuine tap usable.
 await links.nth(2).tap()
 await p.waitForURL(u=>u.pathname==='/trips')
 await p.locator('.tm-trips-home').waitFor()
}
export default async function optics(lab){
 const t=await generate(lab,'optics',{trip:{title:'Một vòng Đà Lạt'},first:{time:'07:30',visit:{minutes:75}}})
 const samples=[]
 for(const [width,height,scheme,engine='edge',motion='no-preference'] of [
  [390,844,'light'],[320,700,'dark'],[1440,900,'light'],[390,844,'dark','webkit'],[1280,800,'dark','edge','reduce']
 ]){
  const mobile=width<1024
  const p=await lab.open({width,height,scheme,engine,motion,mobile,clock})
  const shot=async name=>{
   await settle(p)
   const pending=await p.evaluate(async()=>{
    const dock=document.querySelector('.tm-mobile-bottom nav')?.getBoundingClientRect()
    const bottom=dock?.height && !document.querySelector('dialog[open]') ? dock.top-6 : innerHeight
    const visible=[...document.images].filter(el=>{
     const r=el.getBoundingClientRect()
     return r.width && r.height && r.top<bottom && r.bottom>0 && r.left<innerWidth && r.right>0 && el.checkVisibility?.()!==false
    })
    const finite=document.getAnimations().filter(a=>a.playState==='running' && a.effect?.getTiming().iterations===1)
    await Promise.race([Promise.allSettled([document.fonts.ready,...visible.map(i=>i.decode()),...finite.map(a=>a.finished)]),
     new Promise(resolve=>setTimeout(resolve,1400))])
    return {animations:finite.filter(a=>a.playState==='running').map(a=>a.animationName||a.transitionProperty),
     images:visible.filter(i=>!i.complete).map(i=>[i.getAttribute('class'),i.loading,Math.round(i.getBoundingClientRect().top)])}
   })
   if(pending.images.length || pending.animations.length)sample.pending[name]=pending
   await lab.shot(p,'optics-'+name+'-'+width+'-'+scheme)
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflows')
  }
  const sample={width,scheme,engine,motion,pending:{},errors:[]}
  p.on('pageerror',err=>sample.errors.push({path:new URL(p.url()).pathname,
   name:err.name,message:err.message.slice(0,200),stack:err.stack?.slice(0,350)}))
  samples.push(sample)
  try{
   if(mobile && engine==='edge'){
    // Observe the first dock mount on a fresh document, including after login.
    // Network waits do not count as main-thread stalls.
    await p.addInitScript(()=>{
     window.dockStalls=[]
     new PerformanceObserver(entries=>{
      for(const entry of entries.getEntries()){
       if(entry.duration>=1500)window.dockStalls.push(Math.round(entry.duration))
      }
     }).observe({type:'longtask',buffered:true})
    })
   }
   await lab.login(p,0)
   // login() returns on the redirect. Finish the account request before
   // a full document navigation, including on WebKit.
   await p.locator('.tm-trips-home .tm-trip-preview').first().waitFor()
   if(mobile && engine==='edge'){
    await p.locator('.tm-dock-plate.vitre-toolbar-group').waitFor()
    await settle(p)
    sample.loginStalls=await p.evaluate(()=>window.dockStalls)
    assert.deepEqual(sample.loginStalls,[],'Dock blocked the first signed-in screen')
   }
   await p.goto('/community')
   await p.locator('.tm-feed [data-feed-id]').first().waitFor()
   await shot('feed')
   if(mobile && engine==='edge'){
    sample.feedStalls=await p.evaluate(()=>window.dockStalls)
    assert.deepEqual(sample.feedStalls,[],'Dock blocked the Community feed')
   }
   const trigger=p.locator('[data-create-trigger]:visible')
   await trigger.click()
   await p.locator('#tm-create-actions').waitFor()
   await shot('menu')
   sample.gestures=await p.evaluate(()=>{
    const menu=document.getElementById('tm-create-actions').getBoundingClientRect()
    const buttons=[...document.querySelectorAll('#tm-create-actions a')]
    return {inside:menu.x>=0 && menu.right<=innerWidth && menu.top>=0 && menu.bottom<=innerHeight,
      rows:buttons.map(n=>n.getBoundingClientRect().height)}
   })
   assert(sample.gestures.inside && sample.gestures.rows.length===4 && sample.gestures.rows.every(h=>h>=44))
   await p.keyboard.press('Escape')
   await p.locator('#tm-create-actions').waitFor({state:'hidden'})
   assert(await trigger.evaluate(el=>document.activeElement===el))
   await p.goto('/explore')
   await p.locator('.tm-moment').first().waitFor()
   await shot('explore')
   const accent=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--tm-accent').trim())
   assert.equal(accent,scheme==='dark'?'#98baff':'#2055da')
   if(mobile){
    sample.dock=await targets(p,'.tm-mobile-bottom nav a,.tm-mobile-bottom > button')
    assert.equal(sample.dock.length,5)
    sample.refraction=await p.locator('.tm-dock-plate.vitre-toolbar-group').count()
    assert.equal(sample.refraction,engine==='edge'?1:0)
    assert(sample.dock.every(v=>v.hit&&v.w>=44&&v.h>=44&&Math.abs(v.offset)<1))
   }
   const search=p.getByRole('searchbox')
   await search.fill('cà phê Đà Lạt')
   await search.press('Enter')
   await btn(p,'So sánh').click()
   await p.locator('.tm-compare-pair select').nth(1).waitFor()
   await shot('compare')
   sample.amounts=await p.locator('.tm-compare-sheet .tm-cafe-facts strong').evaluateAll(nodes=>nodes.filter(n=>n.innerText.includes('₫')).map(n=>{
    const range=document.createRange()
    range.selectNodeContents(n)
    return new Set([...range.getClientRects()].map(r=>r.top)).size
   }))
   assert(sample.amounts.length===2 && sample.amounts.every(n=>n===1))
   await p.goto(t.url)
   await p.locator('.tm-plan-step').first().waitFor()
   const add=btn(p,'Thêm hoạt động').first()
   await add.waitFor()
   await shot('plan')
   if(mobile){
    sample.plan=await targets(p,'.tm-mobile-bottom nav a,.tm-shell > .tm-add-day-stop')
    assert.equal(sample.plan.length,5)
    assert(sample.plan.every(v=>v.hit&&v.w>=44&&v.h>=44),JSON.stringify(sample.plan))
   }
   await add.click()
   await btn(p,'Thêm vào lịch').waitFor()
   sample.editor=true
   if(width===390 || width===1440){
    for(const [route,selector] of Object.entries({trips:'.tm-trips-home',profile:'.tm-studio',inbox:'.tm-messages-screen',saved:'.tm-library',today:'.tm-day-home'})){
     await p.goto('/'+route)
     await p.locator(selector).first().waitFor()
     if(route==='today')await p.locator('.tm-today-header :is(button,summary,a):visible').first().click({trial:true,timeout:4000})
     await shot(route)
    }
   }
   if(engine==='webkit'){
    for(let i=0;i<3;i++){
     await p.goto('/inbox')
     await p.locator('.tm-inbox-list a[href^="/inbox/"]').first().waitFor()
     await settle(p)
    }
   }
   if(mobile && engine==='edge' && motion==='no-preference'){
    await p.goto('/explore')
    await p.locator('.tm-moment').first().waitFor()
    await settle(p)
    await pressAndSlide(p)
    sample.cancelled=true
   }
  }catch(error){
   await lab.shot(p,'optics-error-'+width+'-'+scheme)
   sample.error=error.message.slice(0,330)
  }finally{
   await p.context().close()
   await lab.save('optics',samples)
  }
 }
 assert.deepEqual(samples.flatMap(s=>s.error||s.errors.length?[{width:s.width,engine:s.engine,error:s.error,errors:s.errors}]:[]),[])
}
