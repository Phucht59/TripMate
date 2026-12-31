import assert from 'node:assert/strict'
import {btn} from './finance.mjs'
export const routes=[
 ['bai-sao','gia-dinh','Cả nhà đi VinWonders Phú Quốc','Bãi Sao'],
 ['da-lat','ca-phe','Uống cà phê ở Đà Lạt','Hồ Xuân Hương'],
 ['thien-mu','thuyen-song-huong','Ngắm bờ sông Hương từ thuyền rồng','Chùa Thiên Mụ']
]
async function measure(p,kind,idea,parent){
 const result=await p.evaluate(({kind,idea,parent})=>{
  const main=document.querySelector('.tm-place-tasks')
  const add=main.querySelector('.tm-primary')
  const story=document.querySelector('.tm-note-detail')
  const action=story.querySelector('.tm-add-suggestion')||story.querySelector('.tm-venue-save summary')
  if(!action)throw Error('missing action')
  if(kind!=='R0'){
   story.querySelector('h3').textContent=idea
   story.querySelector('.tm-note-area').textContent='Ý tưởng · Chưa có ghim riêng'
   action.textContent='Thêm ý tưởng'
   add.textContent='Thêm '+parent
   const style=document.createElement('style')
   style.textContent='.tm-note-rail button span[aria-hidden]{white-space:nowrap;flex:none}'
   document.head.append(style)
  }
  if(kind==='D'){
   const shell=document.createElement('details')
   const summary=document.createElement('summary')
   summary.textContent='Địa điểm liên quan · '+parent
   shell.style.gridArea='tools'
   shell.append(summary)
   main.before(shell)
   shell.append(main)
  }
  // Blink can lay out descendants of closed details when getClientRects is forced.
  const visible=el=>el.checkVisibility() && el.getClientRects().length>0
  const box=Array.from(document.querySelectorAll('.tm-note-rail span[aria-hidden]')).map(el=>{
   const range=document.createRange()
   range.selectNodeContents(el)
   return range.getClientRects().length
  })
  const same=action.innerText.trim()===add.innerText.trim()
  const related=main.closest('details')?.querySelector('summary')??add
  const outcome={kind,same,correct:story.querySelector('h3').innerText===idea,
   warning:story.innerText.includes('ghim'),parentVisible:visible(related)&&related.innerText.includes(parent),
   firstOther:visible(add)&&add.compareDocumentPosition(action)&Node.DOCUMENT_POSITION_FOLLOWING?1:0,
   extra:visible(add)?0:1,wraps:box.filter(n=>n>1).length,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth)}
  if(kind==='D')related.click()
  if(!visible(add))throw Error('no way back to place action')
  return outcome
 },{kind,idea,parent})
 return result
}
export default async function trial(lab){
 const rows=[]
 for(const width of [1536,390]){
  const p=await lab.open({width,height:width===1536?699:844,mobile:width===390})
  await lab.login(p,0)
  try{
   for(const [place,note,idea,parent] of routes){
    for(let round=0;round<2;round++){
     for(const kind of round?['D','C','R0']:['R0','C','D']){
      await p.goto('/places/'+place+'?note='+note)
      await btn(p,'Thêm vào chuyến đi').waitFor()
      await p.locator('.tm-note-detail').waitFor()
      await p.evaluate(()=>document.fonts.ready)
      const r=await measure(p,kind,idea,parent)
      rows.push({...r,round,place,width})
      await lab.save('B02-trial',rows)
     }
    }
   }
  }finally{await p.context().close()}
 }
 assert.equal(rows.length,36)
 return ['R0','C','D'].map(kind=>{
  const same=rows.filter(row=>row.kind===kind)
  return [kind,...['same','correct','warning','parentVisible','firstOther','extra','wraps','overflow'].map(key=>same.reduce((acc,r)=>acc+Number(r[key]),0))]
 })
}
