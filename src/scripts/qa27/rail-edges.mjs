// Two controls with a visible centre but a clipped trailing edge in the
// stability sample. Check actual touch routing before any automatic scroll
// and keyboard reveal from the preceding chip, on different fresh pages.
import assert from 'node:assert/strict'
import {create} from './e41.mjs'
import {settle} from '../qa96/layers.mjs'
import {see} from '../qa96/finance.mjs'

async function geometry(button){
 return button.evaluate(b=>{
  const el=b.closest('[role=group]'),group=el.getBoundingClientRect()
  const box=b.getBoundingClientRect()
  const x=box.x+box.width/2,y=box.y+box.height/2
  return {x,y,hit:b.contains(document.elementFromPoint(x,y)),focus:b===document.activeElement,
   selected:b.getAttribute('aria-pressed'),text:b.textContent,scroll:el.scrollLeft,
   clippedRight:Math.max(0,box.right-Math.min(group.right,innerWidth)),
   clippedLeft:Math.max(0,Math.max(group.left,0)-box.left)}
 })
}
export default async function railEdges(lab){
 const clock='2027-01-01T14:59:00+07:00'
 lab.visitTime(clock)
 const trip=await create(lab,'rail-edges')
 const rows=[]
 try{
  for(const [w,height,css,prior,name] of [[412,915,'.tm-expense-filters','Ăn uống','Vé tham quan'],[320,700,'.tm-explore-filters','Địa điểm','Bài viết']]){
   for(const mode of ['touch','keyboard']){
    const p=await lab.open({width:w,height,mobile:true,clock})
    const record={width:w,height,name,mode}
    rows.push(record)
    try{
     await lab.login(p,0)
     if(w===412){
      await p.goto(trip.url.replace('/planner','/expenses'))
      await see(p,'Đã chi chung')
     }else{
      await p.goto('/explore')
      const q=p.getByRole('searchbox')
      await q.fill('cà phê Đà Lạt dưới 50k')
      await q.press('Enter')
      await p.locator('.tm-category-results>section>.tm-category-venues .tm-venue-price').nth(1).waitFor()
     }
     const button=value=>p.locator(css).getByRole('button',{name:value,exact:true})
     const b=button(name)
     await b.waitFor()
     await settle(p)
     record.initial=await geometry(b)
     assert.equal(record.initial.selected,'false')
     assert(record.initial.hit)
     if(mode==='keyboard'){
      await button(prior).focus()
      await p.keyboard.press('Tab')
      await settle(p)
      record.focused=await geometry(b)
      assert(record.focused.hit&&record.focused.focus)
      assert(record.focused.clippedRight<=1&&record.focused.clippedLeft<=1)
      await p.keyboard.press('Space')
     }else{
      await p.touchscreen.tap(record.initial.x,record.initial.y)
     }
     await p.locator(css+' button[aria-pressed=true]').filter({hasText:name}).waitFor()
     await settle(p)
     record.after=await geometry(b)
     assert.equal(record.after.selected,'true')
     assert(record.after.hit)
     record.ok=true
    }finally{
     await lab.shot(p,'rail-edge-'+w+'-'+mode)
     await lab.save('rail-edges',rows)
     await p.context().close()
    }
   }
  }
 }finally{lab.visitTime(null)}
}
