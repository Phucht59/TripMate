import assert from 'node:assert/strict'
import {btn,sizes,see} from './finance.mjs'
import {photoActor,remove} from './photoFixture.mjs'
import {makePhotoPost} from '../m6-pilot.mjs'
import {client} from './client.mjs'
const picks='.tm-profile-grid [data-slide-id]'
async function grid(p,id){
 await btn(p,'Ảnh').click()
 await p.locator(picks+'[data-feed-id="'+id+'"]').first().waitFor()
 const ids=await p.locator(picks).evaluateAll(es=>es.map(e=>[e.dataset.feedId,e.dataset.slideId]))
 return ids.sort(([a],[b])=>a.localeCompare(b))
}
async function profile(lab,p,q,items,row){
 const [pub,...hidden]=items
 const privateKeys=hidden.flatMap(item=>[item.id,...item.mediaIds])
 const responses=[],hits=[]
 q.on('response',r=>{
  if(!r.url().includes('/v1/'))return
  if(privateKeys.some(key=>r.url().includes(key)))hits.push('url')
  if((r.headers()['content-type']??'').includes('json'))responses.push(r.text().then(t=>{
   if(privateKeys.some(key=>t.includes(key)))hits.push('response')
  }).catch(()=>{}))
 })
 await p.goto('/profile')
 const self=await grid(p,pub.id)
 for(const item of items)assert(self.some(([a,b])=>a===item.id&&b===item.mediaIds[0]))
 const menu=p.locator('summary[aria-label="Quản lý hồ sơ"]')
 await menu.click()
 await btn(p,'Xem như khách').click()
 await btn(p,'Đóng xem trước').waitFor()
 const preview=await grid(p,pub.id)
 await q.goto('/u/demo-owner')
 const guest=await grid(q,pub.id)
 const allowed=await client(lab)
 await allowed('/v1/posts/'+pub.id)
 for(const item of hidden){
  await allowed('/v1/posts/'+item.id,null,'GET',404)
  const path='/v1/posts/'+item.id+'/media/'+item.mediaIds[0]
  assert.equal((await lab.app.request(path)).status,404)
 }
 await q.locator(picks+'[data-feed-id="'+pub.id+'"] img').first().scrollIntoViewIfNeeded()
 await q.locator(picks+'[data-feed-id="'+pub.id+'"] img').first().evaluate(el=>el.decode())
 await lab.shot(q,'guest-'+row.width)
 await Promise.all(responses)
 row.grid={owner:self.length,preview:preview.length,guest:guest.length,leaks:hits}
 assert.deepEqual(preview,guest)
 for(const key of privateKeys)assert(!JSON.stringify(guest).includes(key))
 assert.deepEqual(hits,[])
 await btn(p,'Đóng xem trước').click()
 assert.deepEqual(await grid(p,pub.id),self)
}
async function preferences(lab,p,row,owner){
 const field=p.getByRole('switch',{name:'Học sở thích du lịch của tôi'})
 const api='/v1/account/community'
 const read=async()=>[await field.isChecked(),(await owner(api)).enabled]
 row.preference=[]
 for(const target of [true,false]){
  await p.goto('/community')
  await p.locator('.tm-post-menu summary').first().click()
  await btn(p,'Vì sao có bài này?').click()
  await p.locator('.tm-topic-sheet summary').click()
  await field.waitFor()
  await see(p,'Tắt để xóa sở thích.')
  assert.deepEqual(await read(),[!target,!target])
  const receipt=p.waitForResponse(r=>r.request().method()==='PUT'&&new URL(r.url()).pathname===api)
  await field.click()
  assert((await receipt).ok())
  await p.goto('/settings/privacy')
  await field.waitFor()
  const checked=await read()
  assert.deepEqual(checked,[target,target])
  row.preference.push(checked)
  await lab.shot(p,'learning-'+row.width+'-'+target)
 }
}
export default async function main(lab,widths=[1536,390,320,768]){
 const author=await photoActor(lab,0),owner=await client(lab,0)
 const rows=[],items=[]
 try{
  for(const visibility of ['public','followers','private']){
   const title=visibility==='public'?'Thuyền ở Hạ Long':'Đá vôi ở Hạ Long'
   items.push(await makePhotoPost(author,{body:title,visibility,placeIds:['ha-long'],location:'Hạ Long',
    files:[visibility==='public'?['m6-boat','Cửa Vạn · David Stanley · CC BY 4.0']:['m6-rock','Đảo · Radek Kucharski · CC BY 2.0']]}))
  }
  for(const [width,height] of sizes.filter(([w])=>widths.includes(w))){
   const p=await lab.open({width,height,mobile:width<900})
   const q=await lab.open({width,height,mobile:width<900})
   const row={width}
   try{
    await lab.login(p,0)
    await profile(lab,p,q,items,row)
    await preferences(lab,p,row,owner)
    rows.push(row)
    await lab.save('profile',rows)
   }catch(e){
    await lab.shot(p,'error')
    await lab.save('attempt',{row,owner:(await p.locator('body').innerText()).slice(0,350),guest:(await q.locator('body').innerText()).slice(0,300)})
    throw e
   }finally{await p.context().close();await q.context().close()}
  }
 }finally{
  const pref=await owner('/v1/account/community')
  if(pref.enabled)await owner('/v1/account/community',{enabled:false,operationId:lab.hash(lab.run+'off').slice(0,24),version:pref.version},'PUT')
  await remove(author,items)
 }
 return rows
}
