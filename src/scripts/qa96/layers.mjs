import assert from 'node:assert/strict'
import {btn} from './finance.mjs'
import {clock} from './fixture.mjs'

export async function instrument(p){
 await p.evaluate(()=>{
  window.trace=[]
  const note=(type,target,flag=false)=>window.trace.push([type,location.pathname+location.search,
   history.state?.idx,document.querySelectorAll('dialog[open]').length,target?.tagName??'-',
   target?.getAttribute?.('aria-label')||target?.getAttribute?.('type')||'',flag])
  for(const type of ['keydown','keyup','cancel','close','popstate','focusin','focusout','pointerdown']){
   for(const capture of [true,false])
    window.addEventListener(type,e=>note(type+(capture?'+':'-'),e.target,e.defaultPrevented),capture)
  }
  const go=history.go
  history.go=function(n){note('go '+n,document.activeElement);return go.call(history,n)}
 })
}
export async function cafes(p){
 const s=p.locator('dialog[open] select')
 const swap=await s.nth(1).inputValue()==='vn-ca-phe-tung'
 await s.nth(swap?0:1).selectOption({label:'Thủy Tạ · Đà Lạt'})
 await s.nth(swap?1:0).selectOption({label:'Cà phê Tùng · Đà Lạt'})
 await p.getByRole('textbox',{name:/Mức chi mỗi người/}).waitFor()
}
export async function state(p){
 return p.evaluate(()=>({path:location.pathname+location.search,idx:history.state?.idx,
  layers:history.state?.usr?.tmLayer?.stack??[],dialogs:document.querySelectorAll('dialog[open]').length,
  active:document.activeElement.tagName,label:document.activeElement.getAttribute('aria-label'),
  query:document.querySelector('[type=search]')?.value,
  events:window.trace?.splice(0)??[]}))
}
export async function settle(p){
 await p.evaluate(async()=>{
  let prev='',n=0
  for(let i=0;n<5;i++){
   if(i>240)throw Error('unstable dialog')
   await new Promise(resolve=>requestAnimationFrame(resolve))
   const key=JSON.stringify([location.pathname,history.state?.idx,window.trace?.length,document.querySelectorAll('dialog[open]').length])
   n=(prev===key&&!document.querySelector('dialog[data-closing]')&&!document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getComputedTiming().endTime!==Infinity))?n+1:0
   prev=key
  }
 })
}
async function start(lab,p){
 await lab.login(p,0)
 await p.goto('/community')
 await p.locator('.tm-feed [data-feed-id]').first().waitFor()
 await p.getByRole('link',{name:'Khám phá',exact:true}).first().click()
 const q=p.getByRole('searchbox')
 await q.fill('da lat')
 await q.press('Enter')
 await instrument(p)
 await btn(p,'So sánh').waitFor()
 await settle(p)
}
async function once(p,mode,where){
 const modal=p.locator('.tm-compare-sheet')
 await btn(p,'So sánh').click()
 await modal.waitFor({timeout:3000})
 await cafes(p)
 await settle(p)
 if(mode==='A'||mode==='D')await modal.evaluate((node,mode)=>{
  const activate=()=>node.querySelector('button[aria-label="Đóng"]').click()
  if(mode==='A')node.addEventListener('keydown',e=>{
   if(!e.target.matches('input[type=time]')||e.key!=='Escape'||e.defaultPrevented)return
   if(CSS.supports('selector(:open)')&&e.target.matches(':open'))return
   e.preventDefault();activate()
  })
  if(mode==='D'){
   let queued=false
   node.addEventListener('cancel',e=>{
    e.stopImmediatePropagation();e.preventDefault()
    if(queued)return
    queued=true;requestAnimationFrame(()=>{if(node.isConnected)activate();queued=false})
   },true)
  }
 },mode)
 const time=modal.locator('input[type=time]')
 if(where==='title'){
  const heading=modal.getByRole('heading',{level:2}).first()
  await heading.focus()
  await p.keyboard.press('Shift+Tab')
  assert(await modal.evaluate(d=>d.contains(document.activeElement)))
  await p.keyboard.press('Tab')
  assert(await modal.evaluate(d=>d.contains(document.activeElement)))
  await heading.focus()
 }else if(where==='money'){
  await modal.locator('input[type=text]').fill('50000')
 }else{
  await time.fill(where==='blank'?'':'08:00')
  await time.focus()
 }
 const before=await state(p)
 let picker
 if(where==='picker'){
  await time.evaluate(t=>t.showPicker())
  await p.waitForFunction(()=>!!document.querySelector('input[type=time]:open'))
  await settle(p)
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!document.querySelector('input[type=time]:open'))
  await settle(p)
  picker=await state(p)
  assert.equal(picker.dialogs,1)
  assert.equal(picker.idx,before.idx)
  assert(!await time.evaluate(t=>t.matches(':open')))
 }
 if(where==='close')await btn(modal,'Đóng').click()
 else if(where==='back')await p.goBack()
 else await p.keyboard.press('Escape')
 await settle(p)
 const after=await state(p)
 const nav=after.events.filter(r=>r[0]==='popstate+').length
 const ok=after.path==='/explore'&&after.query==='da lat'&&after.idx===before.idx-1&&after.dialogs===0&&
  after.layers.length===0&&after.label==='So sánh'&&nav===1
 return {mode,where,before,after,picker,nav,ok}
}
export async function compare(lab,trial=false,strict=true){
 const records=[]
 const frames=trial?[[1536,699],[390,844]]:[[1536,699],[320,700],[390,844],[768,1024]]
 for(const [width,height] of frames){
  for(const reduce of [false,true]){
   for(const mode of !trial?['integrated']:reduce?['D','A','R0']:['R0','A','D']){
    const p=await lab.open({width,height,mobile:width<1000,clock})
    try{
     await p.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'})
     await start(lab,p)
     let pass=0
     const cases=trial?['blank','filled','blank']:['title','blank','filled','money','close','back','filled']
     if(width===1536&&!trial)cases.push('picker')
     for(const where of cases){
      const row=await once(p,mode,where)
      records.push({width,reduce,pass:pass++,...row})
      await lab.save('compare-layers',records)
      if(!row.ok){
       await lab.shot(p,'wrong-'+mode+'-'+width+'-'+where+'-'+reduce)
       if(strict)throw Error(JSON.stringify([width,reduce,mode,where,row.after]))
       break
      }
     }
    }finally{await p.context().close()}
   }
  }
 }
 return records.map(r=>[r.width,r.reduce,r.mode,r.where,r.ok,r.nav])
}
export default async function main(lab){return compare(lab)}
