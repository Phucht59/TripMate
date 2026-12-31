import assert from 'node:assert/strict'
import {btn,sizes,see,textBox} from './finance.mjs'
import {clock} from './fixture.mjs'
import {posts} from './posts.mjs'
import {fill} from './reading.mjs'
const feed='.tm-feed [data-feed-id][data-component=social-post]'
const settle=async p=>p.evaluate(async()=>{
 await document.fonts.ready
 await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 return [history.state.idx,scrollY]
})
async function update(p,lab,f,width){
 await fill(p,lab)
 const reload=btn(p,'Tải bài viết mới')
 const cards=p.locator(feed)
 if(!await reload.isVisible())await btn(p,'Tải thêm').click()
 await reload.scrollIntoViewIfNeeded()
 const path='**/v1/community?mode=for-you'
 const checked=p.waitForResponse(path)
 await reload.click()
 await checked
 await reload.waitFor()
 const before=await settle(p)
 const id=String(9999999999999-Date.now())+'-'+lab.hash('updated'+width).slice(0,32)
 const ref=lab.db.doc('beta2Posts/'+id)
 const title='Chợ đêm vừa mở '+width
 await ref.create({...f.records[1],body:title,createdAt:Date.now()})
 try{
  assert.equal(await cards.count(),24)
  assert(before[1]>1000)
  assert.equal(await p.getByText(title).count(),0)
  const reply=p.waitForResponse(path)
  await reload.click()
  await reply
  await p.waitForFunction(()=>scrollY===0&&document.activeElement?.tagName==='H1')
  await see(p,title)
  assert.equal(await p.locator(feed+'[data-feed-id="'+id+'"]').count(),1)
  const after=await settle(p)
  assert.deepEqual(after,[before[0],0])
  return {before,after,id}
 }finally{await ref.delete()}
}
async function notices(p,lab,row){
 const close=()=>btn(p,row.width>=1024?'Đóng':'Đóng thông báo').click()
 await lab.login(p,0)
 row.back=[]
 for(const [source,back] of [['/settings/privacy',false],['/community',true],['/community',false]]){
  await p.goto(source)
  const bell=p.locator('[data-notice-caller=bell]:visible').first()
  await bell.waitFor()
  if(source==='/community')await p.locator(feed).first().waitFor()
  else await p.locator('main h1').first().waitFor()
  await settle(p)
  await p.evaluate(()=>scrollTo({top:163,behavior:'instant'}))
  const [index,y]=await settle(p)
  const point=await bell.boundingBox()
  const center=[point.x+point.width/2,point.y+point.height/2]
  // locator.click scrolls the sticky header to its in-flow position before
  // dispatch. Hit the visible icon in place instead, and audit the actual click.
  await bell.evaluate(el=>el.addEventListener('click',()=>window.triggerY=scrollY,{once:true,capture:true}))
  if(row.width<1024)await p.touchscreen.tap(...center)
  else await p.mouse.click(...center)
  assert.equal(await p.evaluate(()=>window.triggerY),y)
  await p.waitForURL('**/notifications')
  await btn(p,'Tất cả').click()
  assert.equal(await btn(p,'Tất cả').getAttribute('aria-pressed'),'true')
  if(back)await p.goBack()
  else await close()
  await p.waitForURL('**'+source)
  await p.waitForFunction(()=>document.activeElement?.dataset.noticeCaller==='bell')
  const [current,after]=await settle(p)
  row.back.push({source,back,index,current,y,after})
  assert.equal(index,current)
  assert(Math.abs(y-after)<=2)
 }
 await p.goto('/settings/privacy')
 await p.goto('/notifications')
 await btn(p,'Tất cả').click()
 await close()
 await p.waitForURL('**/community')
 await p.goBack()
 await p.waitForURL('**/settings/privacy')
 row.direct=true
}
export default async function main(lab,widths=[1536,390,320,768]){
 const rows=[]
 const f=await posts(lab)
 try{
  for(const [width,height] of sizes.filter(([w])=>widths.includes(w))){
   const p=await lab.open({width,height,mobile:width<1024,clock})
   const q=await lab.open({width,height,mobile:width<1024})
   const row={width}
   try{
    row.refresh=await update(p,lab,f,width)
    await notices(q,lab,row)
    rows.push(row)
    await lab.save('returns',rows)
   }catch(e){
    await lab.shot(p,'feed')
    await lab.shot(q,'error')
    await lab.save('attempt',{row,text:(await p.locator('body').innerText()).slice(-250),screen:new URL(q.url()).pathname,active:await q.evaluate(()=>document.activeElement?.outerHTML.slice(0,120))})
    throw e
   }finally{await p.context().close();await q.context().close()}
  }
 }finally{await f.undo()}
 return rows.map(r=>r.width)
}
