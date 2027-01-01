import assert from 'node:assert/strict'
import {clock,generate,mockMap} from '../qa96/fixture.mjs'
import {btn,textBox} from '../qa96/finance.mjs'

const sizes=[[844,390],[320,700],[375,667],[360,800],[390,844],[768,1024],[1536,699],
 [412,915],[1024,768],[1280,720],[1366,768],[1536,659],[360,740],[430,932]]
const query='Thủy Tạ Đà Lạt'
const name='Gặp bạn bên hồ'
export const frames=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
export async function measure(dialog){
 return dialog.locator('.tm-pin-results .tm-stop-match').evaluateAll(items=>items.map(el=>{
  const r=el.getBoundingClientRect()
  let top=Math.max(0,r.top),bottom=Math.min(r.bottom,window.visualViewport.height),left=Math.max(0,r.left),right=Math.min(r.right,window.visualViewport.width)
  const parents=[]
  for(let e=el.parentElement;e;e=e.parentElement){
   const box=e.getBoundingClientRect(),style=getComputedStyle(e)
   if(style.overflowY!=='visible'){
    const t=box.top+e.clientTop
    top=Math.max(top,t);bottom=Math.min(bottom,t+e.clientHeight)
    parents.push([e.className||e.tagName,e.clientHeight,e.scrollHeight])
   }
   if(style.overflowX!=='visible'){left=Math.max(left,box.left+e.clientLeft);right=Math.min(right,box.left+e.clientLeft+e.clientWidth)}
  }
  const hits=[[r.x+r.width/2,r.y+r.height/2],[r.left+7,r.top+7],[r.left+7,r.bottom-7],[r.right-7,r.top+7],[r.right-7,r.bottom-7]]
   .map(([x,y])=>el.contains(document.elementFromPoint(x,y)))
  return {height:r.height,visible:Math.max(0,bottom-top),width:r.width,visibleWidth:Math.max(0,right-left),parents,hits,full:bottom-top>=r.height-1&&right-left>=r.width-1&&hits.every(Boolean)}
 }))
}
// CSS-only trials on the same open dialog. No clicks through overlays or forced selections.
const trials={
 A:'.tm-picker .tm-pin-results {min-height:100px;max-height:180px}.tm-picker .tm-dialog-body {grid-auto-rows:max-content}',
 B:'.tm-picker .tm-dialog-body:has(.tm-pin-results) {grid-auto-rows:max-content;align-content:start}.tm-picker .tm-pin-results {max-height:none;overflow:visible}.tm-picker .tm-pin-results~.tm-picker-map {height:150px}@media(max-height:500px){.tm-picker:has(.tm-pin-results) .tm-dialog-footer,.tm-picker .tm-pin-results~* {display:none}}',
}
async function pick(lab,p,w,h,trial){
 const trip=await generate(lab,'pin'+w+'-'+h)
 await p.goto(trip.url)
 await btn(p,/Chi tiết 09:15/).click()
 await textBox(p,'Hoạt động').fill(name)
 await p.locator('summary').filter({hasText:'Địa điểm'}).last().click()
 await btn(p,'Đổi địa điểm').click()
 await btn(p,'Chọn trên bản đồ').click()
 const d=p.getByRole('dialog',{name:/Chọn trên bản đồ|Di chuyển ghim/})
 const search=d.getByRole('searchbox')
 await search.fill(query)
 await btn(d,'Tìm tọa độ').click()
 await d.locator('.tm-pin-results button').nth(1).waitFor({state:'attached'})
 await frames(p)
 const checks=[]
 for(const [variant,css] of Object.entries(trial?{base:null,...trials}:{current:null})){
  const style=css?await p.addStyleTag({content:css}):null
  await frames(p)
  const rows=await measure(d)
  assert.equal(rows.length,2)
  const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
  checks.push({variant,rows,overflow})
  await lab.shot(p,'pin-'+variant+'-'+w+'x'+h)
  if(style)await style.evaluate(el=>el.remove())
 }
 return {w,h,checks}
}
export default async function e36(lab){
 const results=[]
 for(const [width,height] of sizes){
  const p=await lab.open({width,height,mobile:width<=844,clock,motion:'reduce'})
  try{
   await mockMap(p)
   await lab.login(p,0)
   results.push(await pick(lab,p,width,height,process.env.QA27_TRIAL==='1'))
   await lab.save('E36',results)
  }catch(e){await lab.shot(p,'pin-failed-'+width);throw e}
  finally{await p.context().close()}
 }
 assert.deepEqual(results.filter(r=>!r.checks[0].rows[0].full||r.checks[0].overflow>0).map(r=>r.w),[],'The first complete choice must be visible and reachable')
}
