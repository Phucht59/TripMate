import assert from 'node:assert/strict'
import publication from '../qa96/publication.mjs'
import {clock} from '../qa96/fixture.mjs'

// The original flow leaves the publisher on their own profile while another
// context reopens a copy. Check both the raw and the active tab, before and
// after any scrolling. No changes to the result or the withdrawal requests.
async function snapshot(p){
 return p.evaluate(async()=>{
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  const box=e=>{
   if(!e)return null
   const {x,y,width,height}=e.getBoundingClientRect()
   const {position,transform,translate,visibility,display,opacity}=getComputedStyle(e)
   const cx=Math.min(innerWidth-1,x+width/2)
   const cy=Math.min(innerHeight-1,y+height/2)
   return {x,y,width,height,position,transform,translate,visibility,display,opacity,
    hit:e.contains(document.elementFromPoint(cx,cy))}
  }
  const mobile=innerWidth<1024
  const nav=document.querySelector(mobile?'.tm-mobile-utility':'.tm-topbar')
  const dock=document.querySelector('.tm-mobile-bottom')
  const write=document.querySelector('a[href="/guides/new"]')
  const visible=e=>{
   const r=e.getBoundingClientRect(),s=getComputedStyle(e)
   return r.width>0&&r.height>0&&s.visibility==='visible'&&Number(s.opacity)>0&&
    !e.closest('[inert],[hidden]')&&!e.matches(':disabled')&&
    r.y+r.height/2>=0&&r.y+r.height/2<innerHeight
  }
  const actions=[...(mobile?dock:nav).querySelectorAll('a[href],button')].filter(visible)
  const focus=document.activeElement
  return {width:innerWidth,height:innerHeight,hidden:document.hidden,scrollY,
   visual:{top:visualViewport.offsetTop,height:visualViewport.height,scale:visualViewport.scale},
   visibleDialogs:document.querySelectorAll('dialog[open]').length,
   firstPixel:document.elementFromPoint(20,5)?.tagName,
   shell:box(document.querySelector('.tm-shell')),root:box(document.querySelector('#root')),
   bar:box(nav),dock:mobile?box(dock):null,write:box(write),controls:actions.map(box),
   focus:[focus?.tagName,focus?.getAttribute('href')==='/guides/new'],
   animations:document.getAnimations().map(a=>[a.id,a.playState])}
 })
}

export default async function profileReturn(lab){
 const observations=[]
 const record=async(p,name)=>{
  if(!name.startsWith('back-'))return lab.shot(p,name)
  const width=p.viewportSize().width
  const row={width}
  observations.push(row)
  try{
   await p.screenshot({path:lab.root+'/raw-'+width+'.png'})
   row.before=await snapshot(p)
   await lab.shot(p,name)
   row.automatic=await snapshot(p)
   await p.bringToFront()
   row.front=await snapshot(p)
   await p.screenshot({path:lab.root+'/front-'+width+'.png'})
   const action=p.locator('a[href="/guides/new"]').first()
   await action.hover()
   row.hover=await snapshot(p)
   await p.screenshot({path:lab.root+'/hover-'+width+'.png'})
   await p.mouse.wheel(0,-Math.max(300,row.hover.scrollY+20))
   await p.waitForFunction(()=>window.scrollY===0)
   row.top=await snapshot(p)
   await p.screenshot({path:lab.root+'/top-'+width+'.png'})
   const destination=width<1024?p.locator('.tm-mobile-bottom'):p.locator('.tm-topbar')
   const community=destination.locator('nav a[href="/community"]').first()
   if(width<1024)await community.tap()
   else await community.click()
   await p.waitForURL(url=>url.pathname==='/community')
   row.nav=true
  }finally{await lab.save('profile-return',observations)}
 }
 lab.visitTime(clock)
 await publication({...lab,shot:record},[320,390,1536])
 assert.equal(observations.length,3)
 for(const row of observations){
  assert(row.nav)
  for(const stage of ['before','automatic','front','hover','top']){
   const r=row[stage]
   assert(!r.visibleDialogs)
   assert(Math.abs(r.bar.y)<=1,row.width+' '+stage+' top offset '+r.bar.y)
   if(r.dock)assert(Math.abs(r.height-r.dock.y-r.dock.height)<40,row.width+' dock offset')
   assert(r.controls.length>=4&&r.controls.every(v=>v.hit),row.width+' '+stage+' covered control')
   if(stage!=='top')assert(r.write.hit,row.width+' '+stage+' missing write action')
  }
 }
}
