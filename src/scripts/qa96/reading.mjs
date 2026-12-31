import assert from 'node:assert/strict'
import {btn} from './finance.mjs'
import {posts,load} from './posts.mjs'
import {clock} from './fixture.mjs'
const all='.tm-feed [data-feed-id][data-component=social-post]'
const plan='a[href="/trips/new?from=post"]'
const ordered=async p=>p.locator(all).evaluateAll(rows=>rows.map(n=>n.dataset.feedId))
async function stable(p){
 return p.evaluate(async({all,plan})=>{
  await document.fonts.ready
  let n=0,prev='',trace=[]
  for(let i=0;n<6;i++){
   if(i>180)throw Error('Unstable feed')
   await new Promise(resolve=>requestAnimationFrame(resolve))
   const focus=document.activeElement?.closest('[data-feed-id]')?.dataset.feedId
   const r=[scrollY,document.body.scrollHeight,focus,...[...document.querySelectorAll(all)].filter(e=>e.getBoundingClientRect().bottom>0&&e.getBoundingClientRect().top<innerHeight).map(e=>[e.dataset.feedId,Math.round(e.querySelector(plan)?.getBoundingClientRect().top)])]
   const curr=JSON.stringify(r)
   if(curr!==prev)trace.push(r)
   n=curr===prev?n+1:0;prev=curr
  }
  return trace
 },{all,plan})
}
async function locate(p,id){
 return p.evaluate(({all,plan,id})=>{
  const rows=[...document.querySelectorAll(all)]
  const ids=rows.map(e=>e.dataset.feedId)
  const row=rows[ids.indexOf(id)]
  const a=row?.querySelector(plan)
  const rect=a?.getBoundingClientRect()
  const focused=document.activeElement
  return {id,ids,pos:ids.indexOf(id)+1,action:rect?.top,row:row?.getBoundingClientRect().top,
   scroll:scrollY,history:history.length,max:document.scrollingElement.scrollHeight-innerHeight,
   focused:focused?.closest('[data-feed-id]')?.dataset.feedId,exact:!!a&&a===focused,
   visible:!!rect&&rect.top>=0&&rect.bottom<=innerHeight}
 },{all,plan,id})
}
export async function fill(p,lab,width,height){
 await lab.login(p,0)
 await load(p)
 const more=btn(p,'Tải thêm')
 if((await ordered(p)).length<24)await more.click()
 await p.locator(all).nth(23).waitFor()
 await stable(p)
 const list=await ordered(p)
 assert.equal(new Set(list).size,24)
 return list
}
export async function journey(lab,fixture,width,pos,back=false,strict=false,remove=false) {
 const p=await lab.open({width,height:width===390?844:699,mobile:width===390,clock})
 let release
 let ix
 try{
  let pending=0
  const gate=new Promise(res=>release=res)
  await p.route('**/*',async r=>{
   const req=r.request()
   if(req.url().startsWith(lab.baseURL) && (req.resourceType()==='image'||/\/v1\/posts\/[^/]+\/media\//.test(req.url()))){pending++;await gate}
   return r.fallback()
  })
  const list=await fill(p,lab)
  const id=list[pos-1]
  const anchor=p.locator(all).nth(pos-1).locator(plan)
  await anchor.evaluate((el,pos)=>pos===1?scrollTo(0,0):el.scrollIntoView({block:'center',behavior:'instant'}),pos)
  await stable(p)
  // Trigger the product's 1200ms read threshold without sleeping the test.
  await p.clock.fastForward(1300)
  await stable(p)
  const before=await locate(p,id)
  await anchor.click()
  await btn(p,'Về bài viết').waitFor()
  await p.getByText(/Chọn điểm dừng/).first().waitFor()
  ix=fixture.ids.indexOf(id)
  if(remove)await fixture.update(ix,{withdrawn:true})
  lab.reset()
  const undo=async()=>{
   if(back)await p.goBack()
   else await btn(p,'Về bài viết').click()
   await p.locator(all).nth(remove?22:23).waitFor()
  }
  await undo()
  const trace=await stable(p)
  const early=await locate(p,id)
  release()
  await p.evaluate(async()=>Promise.all([...document.images].filter(x=>x.loading!=='lazy'||x.getBoundingClientRect().top<innerHeight&&x.getBoundingClientRect().bottom>0).map(i=>i.decode().catch(()=>{}))))
  const late=await stable(p)
  const after=await locate(p,id)
  const cost=lab.stats()
  let forward
  if(back&&!remove){
   await p.goForward()
   await btn(p,'Về bài viết').waitFor()
   await undo()
   await stable(p)
   forward=await locate(p,id)
  }
  const report={width,pos,back,remove,pending,before,trace,early,late,after,forward,api:cost.api,units:cost.readUnits}
  const key='return-'+width+'-'+pos+(back?'-pop':'-button')+(remove?'-removed':'')
  await lab.save(key,report)
  await lab.shot(p,key)
  if(strict){
   assert(pending>0,'slow image gate inactive')
   const expected=list.filter(a=>!remove||a!==id)
   for(const state of [early,after,forward].filter(Boolean)){
    assert.deepEqual(state.ids,expected)
    if(remove)assert.equal(state.focused,expected[Math.min(pos-1,expected.length-1)])
    else{
     assert(state.visible&&state.exact)
     assert(Math.abs(state.action-before.action)<=4,JSON.stringify({expected:before.action,actual:state.action}))
    }
   }
   if(forward)assert.equal(forward.history,after.history)
  }
  return [width,pos,back,after.pos,Math.round(after.action-before.action),after.exact,pending,remove]
 }finally{
  release?.()
  if(remove&&ix>=0)await fixture.update(ix,{withdrawn:false})
  await p.context().close()
 }
}
export async function cases(lab,fixture,strict=false){
 const results=[]
 for(const [width,pos,back] of [[390,1,false],[1536,1,true],[1536,12,false],[390,12,true],[390,24,false],[1536,24,true],[390,12,true,true]]){
  results.push(await journey(lab,fixture,width,pos,back,strict,results.length===6))
  await lab.save('reading',results)
 }
 return results
}
export default async function main(lab){
 const f=await posts(lab)
 try{return await cases(lab,f,true)}finally{await f.undo()}
}
