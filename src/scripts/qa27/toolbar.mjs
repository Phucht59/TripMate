import assert from 'node:assert/strict'
import {posts} from '../qa96/posts.mjs'
import {fill} from '../qa96/reading.mjs'
import {settle} from '../qa96/layers.mjs'
import {targets,anchor} from './stability-visual.mjs'

const feed='.tm-feed [data-feed-id][data-component=social-post]'
const plan='a[href="/trips/new?from=post"]'
const tabs='.tm-community-header .tm-page-tabs button'
const query='.tm-explore-search input[type=search]'
const filter='.tm-explore-header .tm-filter-toggle'

// Record before router navigation, rather than after a locator has settled.
// During POP a clipped tab above the restored article is intentional. A
// control under the toolbar which still receives hits is a separate case.
async function begin(p){
 await p.evaluate(({query,filter,tabs})=>{
  const samples=[],at=performance.now()
  let frame
  function tick(){
   const nav=document.querySelector('.tm-mobile-utility')?.getBoundingClientRect()
   const edge=nav?.height?nav.bottom:0
   const points=[]
   for(const el of document.querySelectorAll([query,filter,tabs].join(','))){
    if(!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||el.matches(':disabled')||
      el.closest('[inert]')||getComputedStyle(el).pointerEvents==='none')continue
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
    if(!r.width||!r.height)continue
    const stack=document.elementsFromPoint(x,y)
    const hit=stack[0],control=hit?.closest('button,a,input')
    points.push({name:el.ariaLabel||el.innerText,query:el.matches(query),x,y,top:r.top,
     hit:el.contains(hit),live:stack.some(node=>el.contains(node)),
     header:!!hit?.closest('.tm-mobile-utility'),
     other:control?.getAttribute('aria-label')||control?.innerText||hit?.tagName})
   }
   samples.push({t:Math.round(performance.now()-at),path:location.pathname,scroll:scrollY,edge,points})
   if(samples.length<480)frame=requestAnimationFrame(tick)
  }
  tick()
  window.__stopToolbar=()=>{cancelAnimationFrame(frame);delete window.__stopToolbar;return samples}
 },{query,filter,tabs})
}
const end=p=>p.evaluate(()=>window.__stopToolbar())
const check=(row,ok,reason)=>{if(!ok)row.errors.push(reason)}
async function reverse(p,row){
 const first=p.locator(tabs).first(),second=p.locator(tabs).nth(1)
 // Give a known predecessor keyboard focus and place the preceding tab
 // deliberately across the utility edge. Only Shift+Tab may reveal it.
 await second.focus()
 await first.evaluate(el=>{
  const rect=el.getBoundingClientRect()
  const bar=document.querySelector('.tm-mobile-utility')?.getBoundingClientRect()
  const target=bar?.height?bar.bottom/2:rect.height/2
  scrollBy({top:rect.top+rect.height/2-target,behavior:'instant'})
 })
 await settle(p)
 row.reverse={before:await targets(p),point:await anchor(first)}
 await begin(p)
 await p.keyboard.press('Shift+Tab')
 row.reverse.immediate=await targets(p)
 await settle(p)
 row.reverse.frames=await end(p)
 row.reverse.after=await targets(p)
 row.reverse.focus=await anchor(first)
 const a=row.reverse.focus
 const high=row.reverse.frames.at(-1).edge
 check(row,a.focus&&a.hit&&a.visible&&a.top>=high-1,'Shift+Tab left the selected source behind the toolbar')
}

async function journey(lab,p,row){
 const ids=await fill(p,lab)
 const item=p.locator(feed).nth(2).locator(plan)
 await item.waitFor()
 await item.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 await item.focus()
 await settle(p)
 row.start=await anchor(item)
 row.before=await targets(p)
 check(row,row.start.hit&&row.start.scroll>56&&row.start.id===ids[2],'No scrolled third-post anchor')
 await begin(p)
 const explore=p.getByRole('link',{name:'Khám phá',exact:true}).first()
 if(row.width<1024)await explore.tap()
 else await explore.click()
 row.arrival=await targets(p)
 await p.locator(query).first().waitFor()
 await p.locator('.tm-moment').first().waitFor()
 await settle(p)
 row.forward=await end(p)
 row.explore=await targets(p)
 await lab.shot(p,'toolbar-explore-'+row.width)
 const fresh=row.forward.filter(f=>f.path==='/explore'&&f.points.some(n=>n.query))
 row.occluded=fresh.filter(f=>f.points.some(n=>n.header||n.y<f.edge))
 check(row,fresh.length>0,'Missing fresh Explore frames')
 check(row,!row.occluded.length,'Explore controls under the toolbar before typing')
 check(row,fresh.at(-1)?.points.some(n=>n.query&&n.hit),'Search center inaccessible')

 await begin(p)
 await p.goBack()
 row.pop=await targets(p)
 await p.locator(feed).nth(23).waitFor()
 await item.waitFor()
 await settle(p)
 row.returning=await end(p)
 row.after=await targets(p)
 row.restored=await anchor(item)
 row.order=await p.locator(feed).evaluateAll(nodes=>nodes.map(el=>el.dataset.feedId))
 row.popOverlaps=row.returning.filter(f=>f.path==='/community'&&f.points.some(n=>n.live&&n.header&&!n.hit))
 check(row,!row.popOverlaps.length,'Live source under utility bar during POP')
 check(row,JSON.stringify(ids)===JSON.stringify(row.order),'Changed feed order')
 check(row,row.restored.id===ids[2]&&row.restored.hit&&row.restored.focus&&
  Math.abs(row.restored.top-row.start.top)<=4,'POP lost the post, position or focus')
 await lab.shot(p,'toolbar-pop-'+row.width)
 await reverse(p,row)
 await lab.shot(p,'toolbar-reverse-'+row.width)
}

export default async function toolbar(lab){
 const fixture=await posts(lab)
 const rows=[]
 try{
  for(const [width,height] of [[390,844],[320,700],[1536,699]]){
   const p=await lab.open({width,height,mobile:width<1024,engine:'edge',motion:'no-preference'})
   const row={width,height,errors:[]}
   rows.push(row)
   try{await journey(lab,p,row)}
   catch(e){
    row.errors.push(String(e.stack??e).replaceAll(lab.f.password,'[removed]').slice(0,620))
    row.interrupted=await p.evaluate(()=>window.__stopToolbar?.()).catch(()=>null)
   }finally{await p.context().close();await lab.save('toolbar',rows)}
  }
 }finally{await fixture.undo()}
 const failures=rows.filter(r=>r.errors.length).map(r=>[r.width,...r.errors])
 assert.deepEqual(failures,[],'Toolbar '+JSON.stringify(failures).slice(0,600))
}
