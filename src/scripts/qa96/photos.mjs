import assert from 'node:assert/strict'
import {client} from './client.mjs'
import {btn,see,textBox} from './finance.mjs'
import {photoActor,photos,remove} from './photoFixture.mjs'
const card=(p,id)=>p.locator('.tm-feed article[data-feed-id="'+id+'"]').first()
const expectFocus=(p,id)=>p.waitForFunction(id=>document.activeElement?.closest('[data-feed-id]')?.dataset.feedId===id,id)
async function exercise(p,lab,item,keyboard,width,row){
 const {id}=item,c=card(p,id),turn=c.locator('.tm-turn-photo')
 await turn.waitFor()
 await turn.scrollIntoViewIfNeeded()
 await c.locator('.tm-photo-story img').first().waitFor()
 if(keyboard){
  await c.locator('.tm-feed-locale').focus()
  await p.keyboard.press('Tab')
  assert(await turn.evaluate(e=>e===document.activeElement))
  await p.keyboard.press('Enter')
 }else await turn.click()
 const back=c.locator('.tm-photo-reverse')
 await back.waitFor()
 await back.scrollIntoViewIfNeeded()
 const original=await back.evaluate(async el=>{
  await document.fonts.ready
  await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})))
  return [el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]
 })
 assert.deepEqual(original,[0,0])
 const enlarge=await p.addStyleTag({content:'html{font-size:150%!important}.tm-single-stage .tm-photo-story{max-height:178px!important;overflow:hidden}'})
 const large=await back.evaluate(el=>[el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth])
 assert.deepEqual(large,[0,0])
 await lab.shot(p,'large-'+width+'-'+Number(keyboard))
 await enlarge.evaluate(e=>e.remove())
 const map=back.getByRole('link',{name:/Tìm trên bản đồ/})
 const popup=p.waitForEvent('popup')
 const target=await map.getAttribute('href')
 assert.equal(new URL(target).searchParams.get('query'),'Hạ Long')
 // Only a local stand-in. Exercise tab focus, never contact the map provider.
 await p.context().route('https://www.google.com/maps/**',r=>r.fulfill({contentType:'text/html',body:'<title>QA map</title>'}),{times:1})
 await map.click()
 const remote=await popup
 await remote.close()
 await btn(back,'Thêm vào lịch').click()
 const d=p.getByRole('dialog',{name:'Thêm vào chuyến đi'})
 await see(d,'Vịnh Hạ Long')
 await btn(d,'Đóng').click()
 await d.waitFor({state:'hidden'})
 await turn.focus()
 await p.keyboard.press('Escape')
 await back.waitFor({state:'hidden'})
 assert.equal(await c.locator('.tm-photo-story a').first().getAttribute('href'),'/posts/'+id)
 const account=c.locator('.tm-post-plan')
 await account.focus()
 await p.keyboard.press('Shift+Tab')
 await p.keyboard.press('Tab')
 assert(await account.evaluate(e=>e===document.activeElement))
 const metrics=await account.evaluate(el=>{
  const b=el.querySelector('b')
  return {width:el.offsetWidth,height:el.offsetHeight,font:getComputedStyle(b).fontSize,overflow:el.parentElement.scrollWidth-el.parentElement.clientWidth}
 })
 assert(metrics.width>=44&&metrics.height>=44&&metrics.overflow===0)
 row.photos.push({id,keyboard,original,large,metrics})
 if(!keyboard){
  await btn(c,'Đọc tiếp').click()
  assert(!/WebP|128×|https:/.test(await c.locator('.tm-post-body').innerText()))
  const opener=c.locator('.tm-post-menu>summary')
  await opener.click()
  await btn(c,'Chi tiết ảnh').click()
  const credit=p.locator('dialog.tm-photo-details')
  await credit.waitFor()
  assert.equal(await credit.locator('a').count(),2)
  assert((await credit.innerText()).includes('David Stanley'))
  assert(!(await credit.innerText()).includes('128×'))
  assert(!(await c.ariaSnapshot()).includes('128×'))
  await credit.scrollIntoViewIfNeeded()
  await lab.shot(p,'source-'+width)
  await p.keyboard.press('Escape')
  await credit.waitFor({state:'detached'})
  assert(await opener.evaluate(el=>el===document.activeElement))
  await c.getByRole('link',{name:/Thảo luận/}).click()
  await p.waitForURL('**/posts/'+id)
  const send=btn(p,'Gửi bình luận')
  const comment=textBox(p,'Bình luận')
  await comment.fill('   ')
  assert(await send.isDisabled())
  const message='Bến đón khách lúc mấy giờ? '+width
  const comments=lab.db.collection('beta2Posts/'+id+'/comments')
  const before=(await comments.get()).size
  await comment.fill(message)
  const submitted=p.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/v1/posts/'+id+'/comments')
  await send.click()
  const response=await submitted
  assert.equal(response.status(),200)
  const receipt=await response.json()
  assert.equal((await comments.doc(receipt.id).get()).get('body'),message)
  assert.equal((await comments.get()).size,before+1)
  await see(p,message)
  const backToPhoto=btn(p,/Xem ảnh/)
  if(await backToPhoto.isVisible())await backToPhoto.click()
  else await p.locator('.tm-view-toggle').click()
  await p.locator('dialog[open] img:visible').first().waitFor()
  await lab.shot(p,'thread-'+width)
  await p.keyboard.press('Escape')
  await p.waitForURL('**/community?feed=following')
  await expectFocus(p,id)
  assert.equal(await p.evaluate(()=>document.activeElement.ariaLabel),'Thảo luận')
 }
}
export default async function check(lab,widths=[1536,390,320,768]){
 const owner=await client(lab,0)
 const {following}=await owner('/v1/profiles/demo-companion')
 const follow=enabled=>owner('/v1/profiles/demo-companion/follow',{enabled},'PUT')
 const author=await photoActor(lab,1)
 const items=await photos(lab,author)
 const rows=[]
 try{
  if(!following)await follow(true)
  for(const width of widths){
   const p=await lab.open({width,height:width===768?1024:width===390?844:width===320?700:699,mobile:width<900})
   const row={width,photos:[]}
   try{
    await lab.login(p,0)
    lab.reset()
    await p.goto('/community?feed=following')
    await exercise(p,lab,items[0],false,width,row)
    await exercise(p,lab,items[1],true,width,row)
    row.cost=lab.stats()
    rows.push(row)
    await lab.save('photos',rows)
   }catch(e){
    await lab.shot(p,'error')
    await lab.save('attempt',{row,text:(await p.locator('body').innerText()).slice(-350),focus:await p.evaluate(()=>document.activeElement?.outerHTML.slice(0,100))})
    throw e
   }finally{await p.context().close()}
  }
 }finally{await remove(author,items);if(!following)await follow(false)}
 return rows.map(r=>r.photos.map(a=>a.metrics.width))
}
