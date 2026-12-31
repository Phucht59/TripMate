import assert from 'node:assert/strict'
import {sizes,btn} from './finance.mjs'
import {clock} from './fixture.mjs'
import {set,head,option,hint} from './today.mjs'
import {settle} from './layers.mjs'
export default async function verify(lab,widths=[390,1536,320,768],strict=true){
 const trips=await set(lab,lab.run+'-switch')
 const checks=[]
 try{
  for(const width of widths){
   const p=await lab.open({width,height:sizes.find(s=>s[0]===width)[1],mobile:width<1000,clock})
   try{
    await lab.login(p,2)
    await p.goto('/today')
    await head(p).waitFor()
    await btn(p,'Tải lại lịch').waitFor()
    for(const [target,method] of [[trips.past,'click'],[trips.later,'keyboard'],[trips.soon,'click'],[trips.past,width<1000?'touch':'keyboard']]){
     await settle(p)
     const prev=await p.evaluate(()=>scrollY)
     await p.evaluate(()=>{
      window.logs=[]
      const read=()=>[Math.round(scrollY),document.activeElement.tagName,!!document.querySelector('.tm-today-header summary')]
      const log=e=>window.logs.push([e.type,...read()])
      if(!window.track){
       window.track=true
       for(const type of ['scroll','focusin','pointerdown','click'])window.addEventListener(type,log,true)
      }
     })
     const sel=option(p,target)
     const press=async locator=>method==='keyboard'?locator.press('Enter'):method==='touch'?locator.tap():locator.click()
     await press(head(p))
     await sel.waitFor()
     await settle(p)
     const boundary=await sel.boundingBox()
     await press(sel)
     await head(p).locator('[data-today-pin]').waitFor()
     await p.locator('.tm-today-header button[value="'+target.id+'"][aria-pressed=true]').waitFor({state:'attached'})
     await btn(p,'Tải lại lịch').waitFor()
     if(target===trips.past)await hint(p).waitFor()
     await settle(p)
     const entry={width,method,prev,y:Math.round(boundary.y),...await p.evaluate(()=>({
      after:scrollY,focus:document.activeElement.tagName,logs:window.logs,
      visible:document.querySelector('.tm-today-header summary').getBoundingClientRect().top
     }))}
     checks.push(entry)
     await lab.save('switch',checks)
     if(strict){
      assert.equal(entry.after,0)
      assert.equal(entry.focus,'SUMMARY')
      assert(entry.visible>=0)
     }
    }
   }finally{await p.context().close()}
  }
 }finally{for(const f of Object.values(trips))await f.index.delete()}
 return checks.map(c=>[c.width,c.method,c.prev,c.after,c.focus])
}
