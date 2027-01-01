import assert from 'node:assert/strict'
import {client} from './client.mjs'
import {clock} from './fixture.mjs'
import {posts} from './posts.mjs'
import {btn,see,sizes} from './finance.mjs'
const feed='.tm-feed [data-feed-id][data-component=social-post]'
const items=p=>p.locator(feed)
const authors=p=>items(p).evaluateAll(es=>[...new Set(es.map(e=>e.querySelector('a[href^="/u/"]').pathname.split('/')[2]))].sort())
export async function issue(lab,f){
 const uid='tm-ed-v1-'+lab.hash(lab.run+'editorial').slice(0,20)
 const handle='qa-editorial'
 const profile={handle,displayName:'TripMate',tastes:['Cà phê']}
 const batch=lab.db.batch()
 batch.create(lab.db.doc('members/'+uid),{enabled:true,status:'active'})
 batch.create(lab.db.doc('beta2Accounts/'+uid),{...profile,automaticHandle:false})
 batch.create(lab.db.doc('beta2Profiles/'+handle),{...profile,uid})
 await batch.commit()
 const editionAt=f.records[1].createdAt+300000
 await Promise.all([1,2,3].map(i=>f.update(i,{uid,editionAt})))
 await f.update(4,{editionAt})
 await f.update(5,{uid,editionAt:Date.now()+86400000})
 await f.update(6,{uid,editionAt:f.records[6].createdAt-1})
 const owner=await client(lab,0)
 for(const i of [1,2,3,4,5,6]){
  const post=await owner('/v1/posts/'+f.ids[i])
  assert.equal(post.editionAt,i<4?editionAt:undefined)
  assert.equal(post.createdAt,f.records[i].createdAt)
 }
 return {editionAt,undo:async()=>{
  for(const path of ['members/'+uid,'beta2Accounts/'+uid,'beta2Profiles/'+handle])await lab.db.doc(path).delete()
 }}
}
async function verifyIssue(lab,f,p,width,editionAt){
 await p.goto('/community')
 await items(p).first().waitFor()
 const more=btn(p,'Tải thêm')
 if(await more.isVisible())await more.click()
 const rows=[]
 for(const i of [1,2,3]){
  const c=p.locator(feed+'[data-feed-id="'+f.ids[i]+'"]')
  await see(c,/TripMate tuyển chọn/)
  await c.scrollIntoViewIfNeeded()
  const heading=c.locator('.tm-post-heading')
  const state=await heading.evaluate(el=>({
   times:[...el.querySelectorAll('time')].map(t=>Date.parse(t.dateTime)),
   text:el.innerText,
   // The menu intentionally uses 8px of the 16px page gutter.
   excess:Math.max(document.documentElement.scrollWidth-innerWidth,...[...el.querySelectorAll('time,.tm-post-menu')].map(c=>Math.max(c.scrollWidth-c.clientWidth,c.getBoundingClientRect().right-innerWidth,-c.getBoundingClientRect().left))),
   clocks:[...el.querySelectorAll('time')].map(t=>t.innerText)
  }))
  assert.deepEqual(state.times,[f.records[i].createdAt,editionAt])
  assert(state.text.includes('Đăng'))
  assert.equal(state.excess,0)
  assert.deepEqual(state.clocks,[i===1?'06:30':'06:29','06:35'])
  if(i===1)await lab.shot(p,'edition-'+width)
  rows.push(state.times)
 }
 return rows
}
async function bookmark(lab,p,width,keys){
 const third=items(p).nth(2)
 const button=third.locator('.tm-save-action')
 const id=await third.getAttribute('data-feed-id')
 const path='**/v1/saved/post/'+id+'*'
 assert.equal(await button.getAttribute('aria-busy'),'true')
 let release,started
 const hold=new Promise(r=>release=r),hit=new Promise(r=>started=r)
 await p.route(path,async r=>{started(true);await hold;return r.fulfill({status:503,json:{code:'unavailable'}})},{times:1})
 try{
  if(keys){
   await items(p).nth(1).locator('.tm-save-action').focus()
   for(let i=0;i<24&&!await button.evaluate(el=>el===document.activeElement);i++)await p.keyboard.press('Tab')
   assert(await button.evaluate(el=>el===document.activeElement))
  }else await button.scrollIntoViewIfNeeded()
  assert(await Promise.race([hit,p.waitForFunction(()=>false,null,{timeout:2400}).catch(()=>false)]))
  assert.equal(await button.getAttribute('aria-disabled'),'true')
 }finally{release()}
 const retry=btn(third,'Kiểm tra & thử lại')
 await retry.waitFor()
 await lab.shot(p,'retry-'+width+'-'+Number(keys))
 const req=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/saved/post/'+id)
 await retry.click()
 assert.equal((await req).status(),200)
 await third.locator('.tm-save-action[aria-disabled=false]').waitFor()
 assert.equal(await button.getAttribute('aria-pressed'),'false')
 assert.equal(await third.locator('[role=alert]').count(),0)
 const ack=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/saved/post/'+id&&r.request().method()!=='GET')
 await button.click()
 assert((await ack).ok())
 await third.locator('.tm-save-action[aria-pressed=true][aria-busy=false]').waitFor()
 assert.equal(await items(p).locator('.tm-save-action[aria-pressed=true]').count(),1)
 await button.click()
 await third.locator('.tm-save-action[aria-pressed=false][aria-busy=false]').waitFor()
 return {id,keys,status:[503,200],unrelated:0}
}
export default async function check(lab,widths=[1536,390,320,768]){
 const own=await client(lab,0)
 const follow=(who,enabled)=>own('/v1/profiles/demo-'+who+'/follow',{enabled},'PUT')
 const f=await posts(lab)
 const rows=[]
 let ed
 try{
  ed=await issue(lab,f)
  for(const [width,height] of sizes.filter(([width])=>widths.includes(width))){
   const row={width}
   const p=await lab.open({width,height,mobile:width<900,clock})
   try{
    await lab.login(p,0)
    row.times=await verifyIssue(lab,f,p,width,ed.editionAt)
    await btn(p,'Đang theo dõi').click()
    const exit=p.getByRole('link',{name:'Xem bảng tin'})
    await exit.waitFor()
    row.zero=await authors(p)
    assert.deepEqual(row.zero,[])
    await exit.click()
    await items(p).first().waitFor()
    await follow('companion',true)
    await p.goto('/community?feed=following')
    await items(p).nth(2).waitFor()
    row.one=await authors(p)
    assert.deepEqual(row.one,['demo-companion'])
    row.retry=[]
    for(const keyboard of [false,true]){
     if(keyboard){
      await p.goto('/community?feed=following')
      await p.evaluate(()=>scrollTo(0,0))
      await items(p).nth(2).waitFor()
     }
     row.retry.push(await bookmark(lab,p,width,keyboard))
    }
    await follow('viewer',true)
    await p.goto('/community?feed=following')
    await items(p).nth(3).waitFor()
    row.two=await authors(p)
    assert.deepEqual(row.two,['demo-companion','demo-viewer'])
    rows.push(row)
    await lab.save('social',rows)
   }catch(e){
    await lab.shot(p,'error')
    await lab.save('attempt',{row,text:(await p.locator('body').innerText()).slice(0,500),focus:await p.evaluate(()=>document.activeElement.outerHTML.slice(0,180))})
    throw e
   }finally{
    await p.context().close()
    for(const name of ['companion','viewer'])if((await own('/v1/profiles/demo-'+name)).following)await follow(name,false)
   }
  }
 }finally{await f.undo();await ed?.undo()}
 return rows.map(r=>[r.width,r.retry.length])
}
