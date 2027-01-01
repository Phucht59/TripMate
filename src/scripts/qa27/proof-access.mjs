import assert from 'node:assert/strict'
import sharp from 'sharp'
import {btn} from '../qa96/finance.mjs'
import {generate,mockMap} from '../qa96/fixture.mjs'
import {settle} from '../qa96/layers.mjs'

// Additional B03/B04/B10 evidence. The accessibility tree and keyboard events
// below are browser observations, not a recording of a screen reader.
const profiles=[
 {width:1536,height:699,scheme:'dark',motion:'no-preference',scale:1},
 {width:320,height:700,scheme:'light',motion:'no-preference',scale:2},
 {width:375,height:667,scheme:'dark',motion:'reduce',scale:1},
 {width:390,height:844,scheme:'light',motion:'reduce',scale:1,forced:true},
]
const names=['Viết bài','Khoảnh khắc','Tạo chuyến đi','Viết cẩm nang']
const focus=el=>el.evaluate(e=>e===document.activeElement)
const check=(r,ok,msg)=>{if(!ok)r.failures.push(msg)}
const zoom=(p,factor)=>p.evaluate(f=>{document.documentElement.style.fontSize=f*100+'%'},factor)
const shot=(lab,p,r,label)=>p.screenshot({path:lab.root+'/access-'+r.width+'-'+label+'.png',animations:'allow'})
async function inspect(el){
 return el.evaluate(node=>{
  const r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
  const hit=document.elementFromPoint(x,y)
  let top=0,left=0,right=innerWidth,bottom=innerHeight
  for(let n=node.parentElement;n;n=n.parentElement){
   const b=n.getBoundingClientRect(),style=getComputedStyle(n)
   if(style.overflowY!=='visible'){top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom)}
   if(style.overflowX!=='visible'){left=Math.max(left,b.left);right=Math.min(right,b.right)}
   if(n.matches('dialog[open]'))break
  }
  const style=getComputedStyle(node)
  return {active:node===document.activeElement,focusVisible:node.matches(':focus-visible'),
   hit:node.contains(hit),actual:hit?.closest('button,a,summary')?.getAttribute('aria-label')||hit?.tagName,
   rect:[r.x,r.y,r.width,r.height],clip:[left,top,right,bottom],
   full:r.left>=left-1&&r.right<=right+1&&r.top>=top-1&&r.bottom<=bottom+1,
   outline:[style.outlineColor,style.outlineStyle,style.outlineWidth],scroll:scrollY,
   overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth)}
 })
}

// Compare the specified text ink against the pixels under its actual line
// boxes. A temporary text-fill-only screenshot keeps panels, gradients and
// backdrop filters intact. Never treat a transparent panel as a solid swatch.
// Invalid/occluded samples are kept separate. This is not an AA certificate.
async function contrast(p,selector){
 const lines=await p.locator(selector).evaluateAll(nodes=>nodes.flatMap(el=>{
  const style=getComputedStyle(el)
  const context=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  context.fillStyle=style.color
  context.fillRect(0,0,1,1)
  const ink=Array.from(context.getImageData(0,0,1,1).data)
  let opacity=1
  for(let n=el;n;n=n.parentElement)opacity*=Number(getComputedStyle(n).opacity)
  const range=document.createRange()
  range.selectNodeContents(el)
  return Array.from(range.getClientRects()).filter(b=>b.width>1&&b.height>1).map(b=>{
   const visible=b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight&&
    el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))
   return {text:el.innerText,ink,opacity,visible,font:parseFloat(style.fontSize),weight:parseFloat(style.fontWeight),
    rect:[Math.ceil(b.left),Math.ceil(b.top),Math.floor(b.right),Math.floor(b.bottom)]}
  })
 }))
 const png=await p.screenshot({scale:'css',animations:'allow',style:selector+' { -webkit-text-fill-color: transparent !important; text-shadow:none !important }'})
 const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
 const lum=rgb=>rgb.reduce((value,channel,i)=>{
  const s=channel/255
  return value+[.2126,.7152,.0722][i]*(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)
 },0)
 for(const line of lines){
  if(!line.visible||line.opacity!==1||line.ink[3]!==255)continue
  const [x,y,right,bottom]=line.rect,ink=lum(line.ink.slice(0,3))
  const ratios=[]
  for(let j=y;j<bottom;j++)for(let i=x;i<right;i++){
   const at=(j*info.width+i)*info.channels
   const bg=lum(data.subarray(at,at+3))
   ratios.push((Math.max(ink,bg)+.05)/(Math.min(ink,bg)+.05))
  }
  ratios.sort((a,b)=>a-b)
  if(!ratios.length)continue
  line.ratios={min:ratios[0],median:ratios[Math.floor(ratios.length/2)],max:ratios.at(-1)}
  line.target=line.font>=24||(line.weight>=700&&line.font>=18.67)?3:4.5
 }
 return lines
}

async function navigation(lab,p,r){
 await p.goto('/community')
 await p.locator('.tm-feed [data-feed-id] .tm-post-actions').first().waitFor()
 await settle(p)
 const skip=p.locator('.tm-skip-link')
 await p.keyboard.press('Tab')
 r.skip=await inspect(skip)
 check(r,r.skip.active&&r.skip.hit,'First Tab did not reveal the skip link')
 if(r.skip.active){
  await p.keyboard.press('Enter')
  r.skip.main=await focus(p.locator('#main-content'))
  check(r,r.skip.main,'Skip link did not reach main')
  await p.keyboard.press('Tab')
  r.skip.next=await p.evaluate(()=>({inside:document.activeElement.closest('main')!==null,
   label:document.activeElement.getAttribute('aria-label')||document.activeElement.innerText.slice(0,50)}))
  check(r,r.skip.next.inside,'Tab after skip returned to global navigation')
 }
 if(r.scale!==1)await zoom(p,r.scale)
 await settle(p)
 r.nav=await p.getByRole('navigation',{name:'Điều hướng chính'}).first().ariaSnapshot()
 for(const name of ['Cộng đồng','Khám phá','Chuyến đi'])check(r,r.nav.includes(name),'Missing nav name '+name)
 const trigger=btn(p,'Tạo'),panel=p.getByRole('region',{name:'Tạo nội dung'})
 await trigger.press('Enter')
 await panel.waitFor()
 await settle(p)
 r.menuTree=await panel.ariaSnapshot()
 r.menu=[]
 const step=async(key,i)=>{
  if(key)await p.keyboard.press(key)
  const link=panel.getByRole('link',{name:names[i],exact:true})
  await settle(p)
  const record={key,i,...await inspect(link)}
  r.menu.push(record)
  check(r,record.active&&record.hit&&record.full&&!record.overflow,'Menu '+(key||'open')+' '+names[i])
 }
 await step(null,0)
 await step('Tab',1)
 await step('Shift+Tab',0)
 await step('End',3)
 await shot(lab,p,r,'menu')
 if(!r.forced)r.menuContrast=await contrast(p,'#tm-create-actions a strong')
 if(r.width===320){
  await p.setViewportSize({width:700,height:320})
  await step(null,3)
  await shot(lab,p,r,'menu-landscape')
  await step('ArrowDown',0)
  await step('ArrowUp',3)
  await p.setViewportSize({width:r.width,height:r.height})
 }
 await step('Home',0)
 await p.keyboard.press('Escape')
 await panel.waitFor({state:'hidden'})
 await settle(p)
 r.opener=await inspect(trigger)
 check(r,r.opener.active&&r.opener.hit,'Menu did not return to its visible trigger')
}

async function picker(lab,p,r,trip){
 // A stale 503 arrives after a newer success. Both responses are local.
 // The mock is installed before any action can issue a geocoder request.
 await mockMap(p)
 let release
 const gate=new Promise(resolve=>{release=resolve})
 const pattern='https://photon.komoot.io/api/**'
 const stale='Thủy Tạ cũ'
 await p.route(pattern,async route=>{
  const q=new URL(route.request().url()).searchParams.get('q')
  if(q!==stale)return route.fallback()
  r.staleStarted=true
  await gate
  await route.fulfill({status:503,json:{}})
 })
 try{
  await p.goto(trip.url)
  await btn(p,/Chi tiết 09:15/).press('Enter')
  await p.locator('summary').filter({hasText:'Địa điểm'}).last().press('Enter')
  await btn(p,'Đổi địa điểm').press('Enter')
  const launch=btn(p,'Chọn trên bản đồ')
  await launch.press('Enter')
  const d=p.locator('dialog.tm-picker[open]')
  await d.waitFor()
  const search=d.getByRole('searchbox',{name:'Tìm trên bản đồ'})
  await search.fill(stale)
  await search.press('Enter')
  const status=d.getByRole('status').filter({hasText:'Đang tìm'})
  await status.waitFor({state:'attached'})
  r.pending=await status.ariaSnapshot()
  const received=p.waitForResponse(response=>response.url().startsWith('https://photon.komoot.io/api/')&&
   new URL(response.url()).searchParams.get('q')===stale&&response.status()===503)
  // Attach a rejection handler even when an earlier assertion exits this phase.
  received.catch(()=>{})
  const query='Thủy Tạ Đà Lạt'
  await search.fill(query)
  await search.press('Enter')
  const choices=d.locator('.tm-pin-results button')
  await choices.nth(1).waitFor({state:'attached'})
  const match=d.locator('.tm-pin-results')
  r.beforeLate=await match.ariaSnapshot()
  release()
  await received
  await settle(p)
  r.afterLate=await match.ariaSnapshot()
  r.query=await search.inputValue()
  check(r,r.staleStarted&&r.query===query&&r.beforeLate===r.afterLate,'Late failure changed new results')
  for(const text of ['2 kết quả','Đà Lạt','Hà Nội'])check(r,r.afterLate.includes(text),'Missing accessible result '+text)
  check(r,!(await d.getByText(/Không thể tìm lúc này/).count()),'Stale failure announced over results')
  if(r.scale!==1)await zoom(p,r.scale)
  await settle(p)
  r.focus=[]
  await search.focus()
  for(let i=0;i<2;i++){
   const choice=choices.nth(i)
   for(let step=0;step<5&&!await focus(choice);step++)await p.keyboard.press('Tab')
   await settle(p)
   const state=await inspect(choice)
   r.focus.push(state)
   check(r,state.active&&state.hit&&!state.overflow,'Geocoder option '+i+' not keyboard reachable')
   await shot(lab,p,r,'result-'+i)
   if(!r.forced&&i===0)r.pickerContrast=await contrast(p,'.tm-pin-results .tm-stop-match :is(strong,small)')
  }
  await p.keyboard.press('Shift+Tab')
  check(r,await focus(choices.first()),'Reverse Tab left the choices')
  await p.keyboard.press('Escape')
  await d.waitFor({state:'hidden'})
  await settle(p)
  r.restored=await inspect(launch)
  await shot(lab,p,r,'restored')
  check(r,r.restored.active&&r.restored.hit&&r.restored.full,'Picker did not return visible focus to the launch button')
  check(r,(await trip.read()).revision===1,'Canceled picker modified trip')
 }finally{release()}
}

export default async function proofAccess(lab){
 assert.equal(lab.baseURL,'https://127.0.0.1:4173')
 const trip=await generate(lab,'access-'+lab.run)
 const rows=[]
 for(const profile of profiles){
  const p=await lab.open({...profile,engine:'edge',mobile:profile.width<1024})
  const r={...profile,failures:[]}
  rows.push(r)
  try{
   await lab.login(p,0)
   if(profile.forced)await p.emulateMedia({forcedColors:'active',reducedMotion:'reduce'})
   for(const stage of [navigation,picker]){
    try{await stage(lab,p,r,trip)}
    catch(e){
     r.failures.push(stage.name+' '+String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,460))
     await shot(lab,p,r,stage.name+'-error').catch(()=>{})
    }
    await lab.save('proof-access',rows)
   }
  }finally{await p.context().close()}
 }
 const failures=rows.filter(r=>r.failures.length).map(r=>[r.width,...r.failures])
 assert.deepEqual(failures,[],'Access: '+JSON.stringify(failures).slice(0,620))
}
