// Reproduce profile return with no inactive tabs or suspended rendering.
import assert from 'node:assert/strict'
import {create} from '../qa96/publication.mjs'
import {btn} from '../qa96/finance.mjs'
import {example} from '../qa96/guides.mjs'

export default async function foreground(lab){
 const rows=[]
 for(const [width,height,engine] of [[320,700,'edge'],[390,844,'edge'],[1536,699,'edge'],[390,844,'webkit']]){
  const p=await lab.open({width,height,engine,mobile:width<900,scheme:width===390?'light':'dark'})
  const name=engine+'-'+width
  const row={width,height,engine}
  rows.push(row)
  try{
   await lab.login(p,2)
   await create(p,example.title+' · '+name+' '+lab.run,lab,row)
   assert.equal(p.context().pages().length,1)
   await btn(p,'Thu hồi cẩm nang').click()
   const confirmation=btn(p,'Xác nhận thu hồi')
   await confirmation.waitFor()
   await p.evaluate(()=>{
    const result=window.__returnFrames={frames:[],stop:false}
    const start=performance.now()
    function tick(){
     if(result.stop||performance.now()-start>12000)return
     if(location.pathname==='/profile'){
      const mobile=innerWidth<1024
      const header=document.querySelector(mobile?'.tm-mobile-utility':'.tm-topbar')
      const dock=mobile?document.querySelector('.tm-mobile-bottom'):header
      const link=document.querySelector('a[href="/guides/new"]')
      const box=link?.getBoundingClientRect()
      const y=header?.getBoundingClientRect().top
      const nav=dock?.querySelector('nav a[href="/community"]')
      const rect=nav?.getBoundingClientRect()
      const hit=(e,r)=>!!(e&&r&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
      result.frames.push({at:Math.round(performance.now()-start),scrollY,y,hidden:document.hidden,
       nav:hit(nav,rect),navY:rect?.y,first:document.elementFromPoint(20,5)?.tagName,
       link:hit(link,box),linkY:box?.y,focus:!!link&&link===document.activeElement,dialog:!!document.querySelector('dialog[open]')})
     }
     requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
   })
   await confirmation.click()
   await p.waitForURL('**/profile?tab=guides')
   await p.screenshot({path:lab.root+'/'+name+'-initial.png'})
   await p.waitForFunction(()=>window.__returnFrames.frames.some(f=>f.focus&&f.link))
   await p.waitForFunction(()=>{
    const {frames}=window.__returnFrames
    return frames.at(-1).at-frames[0].at>=650
   })
   row.frames=await p.evaluate(()=>{
    window.__returnFrames.stop=true
    return window.__returnFrames.frames
   })
   await p.screenshot({path:lab.root+'/'+name+'-ready.png'})
   const action=p.locator(width<1024?'.tm-mobile-bottom nav a[href="/community"]':'.tm-topbar nav a[href="/community"]')
   if(width<1024)await action.tap()
   else await action.click()
   await p.waitForURL(url=>url.pathname==='/community')
   row.arrival=true
  }catch(error){
   row.frames=await p.evaluate(()=>window.__returnFrames?.frames)
   await lab.shot(p,'error-'+name)
   throw error
  }finally{
   await lab.save('foreground',rows)
   await p.context().close()
  }
 }
 for(const row of rows){
  const settled=row.frames.at(-1)
  assert(row.arrival&&row.frames.length>1&&settled.link&&settled.focus&&settled.nav)
  assert(row.frames.every(frame=>!frame.hidden))
  const headers=row.frames.filter(f=>f.y!==undefined)
  assert(headers.length>1&&headers.every(f=>Math.abs(f.y)<=1),'Header offset '+row.width)
  assert(headers.filter(f=>!f.dialog).every(f=>f.nav),'Covered navigation '+row.width)
 }
}
