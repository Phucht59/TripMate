import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {client} from '../qa96/client.mjs'
import {btn} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
import {stable,measure} from '../qa96/map.mjs'
import {photoActor,photos,remove} from '../qa96/photoFixture.mjs'
import {capture,interrupt} from './motion-sampler.mjs'
import {audit} from './motion-gates.mjs'

const media=[['edge',1536,699],['edge',390,844],['webkit',390,844]]
const activate=(row,target)=>row.mobile?target.tap():target.click()
const key=p=>p.keyboard.press('Escape')
const center=el=>el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
const visible=selector=>document.querySelector(selector)?.getClientRects().length>0
const ready=async p=>{await p.evaluate(()=>document.fonts.ready);await settle(p)}
const saveStart=(lab,p,row,name)=>p.screenshot({path:lab.root+'/motion-'+row.id+'-'+name+'-start.png',animations:'allow'})
function check(row,ok,why){if(!ok)row.issues.push(why)}
function probe(lab,p,row){
 return (name,targets,action,shot=false)=>capture(lab,p,row,name,targets,action,ready,{shot})
}

async function community(lab,p,row,id){
 const inspect=probe(lab,p,row)
 // Hold the local fixture bytes until the first visible layout is measured.
 // The route is pinned to the isolated lab origin and returns the real image.
 const prefix='.tm-feed article[data-feed-id="'+id+'"]'
 const photo={turn:prefix+' .tm-turn-photo',story:prefix+' .tm-photo-story',
  bitmap:prefix+' .tm-photo-story img',reverse:prefix+' .tm-photo-reverse',place:prefix+' .tm-reverse-copy a'}
 const turn=p.locator(photo.turn),reverse=p.locator(photo.reverse)
 const pattern=lab.baseURL+'/v1/posts/'+id+'/media/**'
 let release
 const held=new Promise(resolve=>{release=resolve})
 row.heldImages=0
 const onImage=async r=>{row.heldImages++;await held;await r.continue()}
 await p.route(pattern,onImage)
 try{
  await p.goto('/community?feed=following')
  await turn.waitFor()
  await center(turn)
  await ready(p)
  await saveStart(lab,p,row,'photo-load')
  const image=await inspect('photo-load',photo,async()=>{
   release()
   await p.waitForFunction(selector=>{
    const el=document.querySelector(selector)
    return el?.complete&&el.naturalWidth>0
   },photo.bitmap)
  },true)
  row.photoShift=image.motion.story?.maxShift
 }finally{release();await p.unroute(pattern,onImage)}
 await center(turn)
 await ready(p)
 await saveStart(lab,p,row,'photo')
 await inspect('photo-open',photo,async()=>{
  await activate(row,turn)
  await reverse.waitFor()
 },true)
 await inspect('photo-close',photo,async()=>{
  await key(p)
  await reverse.waitFor({state:'hidden'})
 })
 await inspect('photo-interrupt',photo,async()=>{
  await turn.press('Enter')
  await p.waitForFunction(visible,photo.reverse)
  await interrupt(p)
  await key(p)
  await reverse.waitFor({state:'hidden'})
 },true)
 check(row,await turn.getAttribute('aria-expanded')==='false','photo still expanded')
 check(row,await turn.evaluate(e=>e===document.activeElement),'lost photo focus')

 await createMenu(lab,p,row)
 await tabs(lab,p,row,turn)
}

async function createMenu(lab,p,row){
 const inspect=probe(lab,p,row)
 await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
 await ready(p)
 const menu={trigger:'[data-create-trigger]',panel:'#tm-create-actions',first:'#tm-create-actions a:first-of-type',
  second:'#tm-create-actions a:nth-of-type(2)',third:'#tm-create-actions a:nth-of-type(3)',last:'#tm-create-actions a:last-of-type'}
 const trigger=btn(p,'Tạo'),panel=p.locator(menu.panel)
 await saveStart(lab,p,row,'menu')
 await inspect('menu-open',menu,async()=>{
  await activate(row,trigger)
  await panel.waitFor()
 },true)
 row.menuLinks=await panel.locator('a').evaluateAll(ls=>ls.map(e=>e.getAttribute('href')))
 check(row,row.menuLinks.join(' ')==='/community?create=post /community?create=story /trips/new /guides/new','create order')
 await inspect('menu-close',menu,async()=>{
  await key(p)
  await panel.waitFor({state:'hidden'})
 })
 await inspect('menu-interrupt',menu,async()=>{
  await trigger.press('Enter')
  await p.waitForFunction(visible,menu.panel)
  await interrupt(p)
  await key(p)
  await panel.waitFor({state:'hidden'})
 },true)
 check(row,await trigger.evaluate(e=>e===document.activeElement),'lost create focus')
}

async function tabs(lab,p,row,turn){
 const inspect=probe(lab,p,row)
 const scope='.tm-community-header .tm-page-tabs'
 const tabs={group:scope,forYou:scope+' button:nth-child(1)',following:scope+' button:nth-child(2)',
  first:'.tm-feed [data-feed-id]'}
 const first=p.locator(tabs.forYou),second=p.locator(tabs.following)
 row.sources=await p.locator(scope+' button').allInnerTexts()
 check(row,row.sources.join('|')==='Dành cho bạn|Đang theo dõi|Nhóm','feed sources')
 await saveStart(lab,p,row,'tab')
 await inspect('tab-change',tabs,async()=>{
  await activate(row,first)
  await p.waitForFunction(visible,tabs.forYou+'[aria-pressed=true]')
  await p.locator(tabs.first).first().waitFor()
 },true)
 await inspect('tab-interrupt',tabs,async()=>{
  await second.press('Enter')
  await p.waitForFunction(visible,tabs.following+'[aria-pressed=true]')
  await interrupt(p)
  await first.press('Enter')
  await p.waitForFunction(visible,tabs.forYou+'[aria-pressed=true]')
  await p.locator(tabs.first).first().waitFor()
 },true)
 await inspect('tab-return',tabs,async()=>{
  await activate(row,second)
  await turn.waitFor()
 })
 check(row,await second.getAttribute('aria-pressed')==='true','following tab not restored')
}

async function explore(lab,p,row){
 const inspect=probe(lab,p,row)
 await p.goto('/explore')
 const term='cà phê Đà Lạt',q=p.getByRole('searchbox')
 await q.fill(term)
 await q.press('Enter')
 const sheet={trigger:'.tm-pin-count button[aria-label="So sánh"]',sheet:'.tm-compare-sheet[open]',
  close:'.tm-compare-sheet [aria-label="Đóng"]',choice:'.tm-compare-sheet select'}
 const modal=p.locator('.tm-compare-sheet'),trigger=btn(p,'So sánh')
 await trigger.waitFor()
 await center(trigger)
 await ready(p)
 await saveStart(lab,p,row,'sheet')
 await inspect('sheet-open',sheet,async()=>{
  await activate(row,trigger)
  await modal.waitFor()
 },true)
 await inspect('sheet-close',sheet,async()=>{
  await activate(row,btn(modal,'Đóng'))
  await modal.waitFor({state:'hidden'})
 })
 await inspect('sheet-interrupt',sheet,async()=>{
  await trigger.press('Enter')
  await p.waitForFunction(visible,'.tm-compare-sheet')
  await interrupt(p)
  await key(p)
  await modal.waitFor({state:'hidden'})
 },true)
 check(row,await trigger.evaluate(e=>e===document.activeElement),'lost compare focus')
 check(row,await q.inputValue()===term,'lost compare query')

 const url='/places/vn-ca-phe-tung'
 const detail={result:'main a[href="'+url+'"]',detail:'.tm-place-page',title:'.tm-place-page h1',
  back:'.tm-place-page .tm-guide-nav .tm-inline-action',query:'[type=search]'}
 const result=p.locator(detail.result).filter({visible:true}).first()
 const opened=async()=>{
  await p.waitForURL(u=>u.pathname===url)
  await p.locator('.tm-place-intro').first().waitFor()
 }
 const returned=async()=>{
  await p.waitForURL(u=>u.pathname==='/explore')
  await result.waitFor()
 }
 await result.waitFor()
 await center(result)
 await ready(p)
 await saveStart(lab,p,row,'detail')
 // Deliberate latency on only the local place read. A warm client may avoid
 // the request entirely, so keep the actual intercepted count in the report.
 const pattern=lab.baseURL+'/v1'+url
 row.heldPlaces=0
 const onPlace=async route=>{row.heldPlaces++;await delay(280);await route.continue()}
 await p.route(pattern,onPlace)
 try{
  await inspect('detail-open',detail,async()=>{
   await activate(row,result)
   await opened()
  },true)
 }finally{await p.unroute(pattern,onPlace)}
 await inspect('detail-back',detail,async()=>{
  await activate(row,p.locator(detail.back).first())
  await returned()
 },true)
 row.back={query:await q.inputValue(),focus:await result.evaluate(e=>e===document.activeElement)}
 check(row,row.back.query===term,'lost detail query')
 await inspect('detail-interrupt',detail,async()=>{
  await result.press('Enter')
  await p.waitForURL(u=>u.pathname===url)
  await interrupt(p)
  await p.goBack()
  await returned()
 },true)
 await inspect('back-interrupt',detail,async()=>{
  await p.goForward()
  await opened()
  await ready(p)
  await p.goBack()
  await p.waitForURL(u=>u.pathname==='/explore')
  await interrupt(p)
  await p.goForward()
  await opened()
 },true)
 await p.goBack()
 await returned()
 await ready(p)
 check(row,await q.inputValue()===term,'lost interrupted detail query')
}

// E88, Q41–44. Keep both the selected pin and the nearby cluster: their
// identities can differ. Never score a temporarily disabled button as a miss.
const atlas='.tm-discover-page>.tm-atlas'
const map={map:atlas,resize:'.tm-resize-map',selected:atlas+' .tm-map-pin[aria-pressed=true]',
 cluster12:atlas+' .tm-map-pin[aria-label*="12 địa điểm"]',add:atlas+' .tm-add-pin',
 prev:atlas+' .tm-pin-pager button:first-child',next:atlas+' .tm-pin-pager button:last-child',
 zoom:atlas+' .tm-zoom button:first-child',minus:atlas+' .tm-zoom button:nth-child(2)',
 center:atlas+' .tm-zoom button:nth-child(3)',search:atlas+' .tm-search-area',
 save:atlas+' .tm-save-action',retry:atlas+' .tm-map-status button',callout:atlas+' .tm-place-callout a'}
async function e88(lab,p,row){
 const mapReady=async page=>{
  await stable(page)
  // useCamera runs on RAF rather than WAAPI. Marker rectangles can be
  // stable for several ticks while the map is still interpolating.
  await page.locator(map.search+':enabled').waitFor()
  await stable(page)
 }
 const inspect=(name,action,shot=false)=>capture(lab,p,row,name,map,action,mapReady,{map:true,shot})
 const saveGrid=async name=>{
  const grid=await measure(p,name)
  const cluster=p.locator(map.cluster12).first()
  if(await cluster.isVisible())grid.cluster12=await cluster.evaluate(e=>{
   const {x,y,width:w,height:h}=e.getBoundingClientRect()
   const misses=[]
   for(let i=1;i<10;i++)for(let j=1;j<10;j++){
    const hit=document.elementFromPoint(x+i*w/10,y+j*h/10)
    if(!e.contains(hit))misses.push([i,j,hit?.closest('button,a')?.getAttribute('aria-label')??hit?.tagName])
   }
   return {label:e.getAttribute('aria-label'),rect:[x,y,w,h],misses}
  })
  await lab.save('motion-'+row.id+'-'+name+'-grid',grid)
  const centers=Object.fromEntries(Object.entries(grid.controls).map(([key,c])=>[key,c.center]))
  row.grids.push({name,scrollY:grid.scrollY,centers,cluster12Misses:grid.cluster12?.misses.length})
  for(const k of ['zoom','add','cluster','prev','next'])check(row,centers[k]==='hit',name+': '+k+' center '+centers[k])
 }
 await p.goto('/explore')
 const q=p.getByRole('searchbox'),toggle=p.locator(map.resize)
 await q.fill('da lat')
 await q.press('Enter')
 await btn(p,/Xem trên bản đồ · Cà phê Tùng/).tap()
 await p.locator(map.selected).waitFor()
 await stable(p)
 await inspect('street',async()=>{
  await p.locator(map.selected).tap()
  await p.locator(map.search+':enabled').waitFor()
 })
 if(await btn(p,'Mở rộng danh sách').isVisible())await inspect('list',()=>toggle.tap())
 await saveGrid('direct320')
 await saveStart(lab,p,row,'scroll')
 await inspect('scroll',()=>p.evaluate(()=>window.scrollTo({top:177,behavior:'instant'})),true)
 await inspect('resize390',()=>p.setViewportSize({width:390,height:844}),true)
 await saveGrid('resize390')
 await inspect('large-map',()=>toggle.tap(),true)
 await saveGrid('large-map')
 await inspect('compact-map',()=>toggle.tap(),true)
 for(let i=1;i<=3;i++)await saveGrid('compact-'+i)
 await inspect('toggle-interrupt',async()=>{
  await toggle.press('Enter')
  await interrupt(p)
  await p.keyboard.press('Space')
 })
 check(row,await toggle.getAttribute('aria-expanded')==='false','interrupted list collapse')
 const link=p.locator(map.callout)
 const entry=await link.getAttribute('href')
 await inspect('next',()=>btn(p,'Điểm tiếp theo').tap())
 check(row,await link.getAttribute('href')!==entry,'next did not move')
 await inspect('previous',()=>btn(p,'Điểm trước').press('Enter'))
 check(row,await link.getAttribute('href')===entry,'previous did not restore')
 await inspect('resize320',()=>p.setViewportSize({width:320,height:700}),true)
 await saveGrid('return320')
}

export const menuOnly=lab=>run(lab,'menu')
export const mapOnly=lab=>run(lab,'map')
export const quick=lab=>run(lab,'quick')
export default function motion(lab){return run(lab,'full')}

async function run(lab,scope){
 assert.equal(lab.baseURL,'https://127.0.0.1:4173')
 const rows=[]
 const save=()=>lab.save('motion',rows)
 async function scenario(engine,width,height,motion,rate,jobs){
  const mobile=width<1024
  const id=[engine,width,motion,rate+'x'].join('-')
  const row={id,engine,width,height,mobile,motion,rate,traces:{},issues:[],grids:[]}
  rows.push(row)
  const p=await lab.open({engine,width,height,mobile,motion,scheme:mobile?'light':'dark'})
  try{
   row.version=p.context().browser().version()
   await lab.login(p,0)
   if(rate!==1){
    const session=await p.context().newCDPSession(p)
    await session.send('Emulation.setCPUThrottlingRate',{rate})
   }
   for(const [section,job] of Object.entries(jobs)){
    try{await job(p,row)}
    catch(e){
     row.issues.push(section+' '+String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,700))
     await p.screenshot({path:lab.root+'/motion-'+id+'-'+section+'-error.png',animations:'allow',
      mask:[p.locator('input[name=email],input[name=password]')]}).catch(()=>{})
    }
    await save()
   }
   for(const [name,t] of Object.entries(row.traces)){
    check(row,t.reduced===(motion==='reduce'),name+' motion preference')
    check(row,t.rafCount>0,name+' no RAF samples')
    check(row,t.end.dialogs===(name==='sheet-open'?1:0),name+' unexpected open dialog')
    if(motion==='reduce')check(row,!t.effects.some(x=>/^tm-(turn-ledger|arrive-|heading-|row-|panel-enter)/.test(x)),name+' motion ran under reduce')
   }
  }catch(e){
   row.issues.push(String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,700))
   await p.screenshot({path:lab.root+'/motion-'+id+'-error.png',animations:'allow',mask:[p.locator('input[name=email],input[name=password]')]}).catch(()=>{})
  }finally{await p.context().close();await save()}
 }
 if(scope==='full')await full(lab,scenario)
 else if(scope!=='map')for(const [engine,width,height] of media){
  for(const preference of ['no-preference','reduce']){
   await scenario(engine,width,height,preference,1,{menu:async(p,row)=>{
    await p.goto('/community')
    await p.locator('.tm-community-header .tm-page-tabs').waitFor()
    await createMenu(lab,p,row)
   }})
  }
 }
 if(scope!=='menu')for(const [engine,preference,rate] of [['edge','no-preference',1],['edge','no-preference',4],['edge','reduce',1],['webkit','no-preference',1]])
  await scenario(engine,320,700,preference,rate,{e88:(p,row)=>e88(lab,p,row)})
 const failures=rows.filter(r=>r.issues.length).map(r=>[r.id,...r.issues])
 for(const kind of ['menu','map']){
  if(scope==='menu'&&kind==='map'||scope==='map'&&kind==='menu')continue
  try{
   const report=await audit(lab.root,rows,kind)
   await lab.save('motion-'+kind+'-gate',report)
   for(const r of report)if(r.bad.length)failures.push([r.file,r.bad.length,r.bad[0]])
  }catch(error){failures.push([kind,String(error.message).slice(0,200)])}
 }
 assert.deepEqual(failures,[],'motion: '+JSON.stringify(failures).slice(0,650))
}

async function full(lab,scenario){
 const owner=await client(lab,0)
 const {following}=await owner('/v1/profiles/demo-companion')
 const follow=enabled=>owner('/v1/profiles/demo-companion/follow',{enabled},'PUT')
 const author=await photoActor(lab,1)
 let items=[]
 try{
  items=await photos(lab,author)
  if(!following)await follow(true)
  for(const [engine,width,height] of media){
   for(const preference of ['no-preference','reduce']){
    await scenario(engine,width,height,preference,1,{
     community:(p,row)=>community(lab,p,row,items[0].id),
     explore:(p,row)=>explore(lab,p,row)
    })
   }
  }
 }finally{
  try{await remove(author,items)}
  finally{if(!following)await follow(false)}
 }
}
