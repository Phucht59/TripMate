// Runs only inside the isolated Firebase lab (scripts/qa96/run.ps1 -Case ui-review).
import assert from 'node:assert/strict'
import {client} from './client.mjs'
import {photoActor} from './photoFixture.mjs'
import {makePhotoPost} from '../m6-pilot.mjs'
import {settle} from './layers.mjs'

async function composer(lab,width,height){
 const p=await lab.open({width,height,mobile:width<1000})
 try{
  await lab.login(p,0)
  await p.goto('/community?create=post')
  const field=p.locator('.tm-primary-caption textarea')
  const submit=p.locator('dialog .tm-dialog-footer button[type=submit]')
  const body='Còn nhớ buổi chiều ở vịnh'
  await field.fill(body)
  await p.context().setOffline(true)
  await p.getByText(/Bạn vẫn có thể viết nháp/).waitFor()
  assert(await submit.isDisabled())
  await field.fill(body+' Hạ Long')
  await lab.shot(p,'draft-offline-'+width)
  await p.context().setOffline(false)
  await p.getByText(/Bạn vẫn có thể viết nháp/).waitFor({state:'hidden'})
  assert.equal(await field.inputValue(),body+' Hạ Long')
  assert(await submit.isEnabled())
 }catch(e){await lab.shot(p,'composer-error');throw e}
 finally{await p.context().close()}
}

async function discussion(lab,width,height,id,count){
 const p=await lab.open({width,height,mobile:width<1000,scheme:'light'})
 try{
  await p.goto('/posts/'+id+'?discussion=1')
  const d=p.locator('.tm-dialog-post-detail')
  await d.locator('.tm-guest-comment').waitFor()
  if(!count)await d.getByText('Chưa có bình luận',{exact:true}).waitFor()
  else await d.locator('.tm-reply').first().waitFor()
  await settle(p)
  const scroll=d.locator('.tm-discussion-scroll')
  const close=d.locator('.tm-dialog-header .tm-icon-button').last()
  const before=await close.boundingBox()
  const metrics=await scroll.evaluate(el=>{
   el.scrollTop=el.scrollHeight
   return {scroll:el.scrollTop,overflow:el.scrollWidth-el.clientWidth,replies:el.querySelectorAll('.tm-reply').length}
  })
  assert(metrics.overflow<=1,JSON.stringify(metrics))
  if(count===20)assert(metrics.scroll>0)
  assert.equal(metrics.replies,Math.min(count,20))
  const after=await close.boundingBox()
  assert(before && after && after.y>=0 && after.y+after.height<=height && Math.abs(before.y-after.y)<=1)
  await lab.shot(p,'discussion-'+width+'-'+count)
  return {count,width,...metrics}
 }catch(e){await lab.shot(p,'discussion-error');throw e}
 finally{await p.context().close()}
}

async function album(lab,width,height,id){
 const p=await lab.open({width,height,mobile:width<1000})
 try{
  await lab.login(p,0)
  await p.goto('/community?feed=following')
  const post=p.locator('.tm-feed [data-feed-id="'+id+'"]').first()
  const strip=post.locator('.tm-photo-story')
  const trigger=post.locator('.tm-post-menu>summary')
  await strip.locator('img').first().waitFor()
  await trigger.scrollIntoViewIfNeeded()
  for(const index of [0,1]){
   if(index)await strip.evaluate(el=>el.scrollTo({left:el.clientWidth,behavior:'instant'}))
   await settle(p)
   assert(!/\.jpg|WebP|creativecommons|Tác giả mẫu/.test(await post.innerText()))
   await trigger.click()
   await settle(p)
   const y=await p.evaluate(()=>scrollY)
   const photo=await strip.evaluate(el=>el.scrollLeft)
   await post.getByRole('button',{name:'Chi tiết ảnh'}).click()
   const details=p.locator('dialog.tm-photo-details')
   await details.waitFor()
   assert.equal(await details.locator('a').count(),2)
   assert.match(await details.innerText(),/Tác giả mẫu/)
   assert.equal(await details.locator('a').first().getAttribute('href'),'https://commons.wikimedia.org/wiki/File:Sample'+index+'.jpg')
   await settle(p)
   await lab.shot(p,'album-'+width+'-'+index)
   await p.keyboard.press('Escape')
   await details.waitFor({state:'detached'})
   await settle(p)
   assert(await trigger.evaluate(el=>el===document.activeElement))
   const current=await p.evaluate(()=>scrollY)
   assert(Math.abs(current-y)<=2,'scroll before '+y+' after '+current+' index '+index)
   assert(Math.abs(await strip.evaluate(el=>el.scrollLeft)-photo)<=2)
  }
 }catch(e){await lab.shot(p,'album-error');throw e}
 finally{await p.context().close()}
}

export default async function review(lab){
 const report={draft:[],discussion:[],album:[],failures:[]}
 const check=async(name,fn)=>{
  try{await fn();console.log('PASS',name)}
  catch(e){console.error('FAIL',name,e.message.slice(0,260));report.failures.push([name,e.stack.slice(0,420)])}
  await lab.save('review',report)
 }
 for(const [w,h] of [[390,844],[1366,768]])await check('draft '+w,async()=>{await composer(lab,w,h);report.draft.push(w)})
 const owner=await client(lab,0)
 await owner('/v1/profiles/demo-companion/follow',{enabled:true},'PUT')
 const actor=await photoActor(lab,1)
 const src='https://commons.wikimedia.org/wiki/File:Sample'
 const credit=['Tác giả mẫu','Bến thuyền',src+'0.jpg','Vịnh',src+'1.jpg','WebP','https://creativecommons.org/licenses/by/4.0/','CC BY 4.0'].join(' · ')
 const {id}=await makePhotoPost(actor,{body:'Dạo quanh vịnh.\n\n📷 '+credit,files:[['m6-boat','Bến thuyền'],['m6-rock','Vịnh']],visibility:'public',location:'Hạ Long',placeIds:['ha-long']})
 await actor.tab.context().close()
 for(const [w,h] of [[390,844],[1366,768]])await check('album '+w,async()=>{await album(lab,w,h,id);report.album.push(w)})
 for(let i=0;i<=20;i++){
  if(i)await owner('/v1/posts/'+id+'/comments',{body:'Đây là bến ở khu vực nào của vịnh Hạ Long vậy bạn? '+i,placeIds:[],operationId:lab.hash(id+'-comment-'+i).slice(0,20)})
  if([0,1,20].includes(i))for(const [w,h] of [[320,700],[768,1024],[1366,768]])await check('comments '+w+' '+i,async()=>report.discussion.push(await discussion(lab,w,h,id,i)))
 }
 assert.deepEqual(report.failures,[])
}
