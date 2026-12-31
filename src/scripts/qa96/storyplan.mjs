import assert from 'node:assert/strict'
import {btn,see,textBox} from './finance.mjs'
import {posts} from './posts.mjs'
import {clock} from './fixture.mjs'
import {fill} from './reading.mjs'
import {client} from './client.mjs'
const card=(p,id)=>p.locator('.tm-feed [data-feed-id="'+id+'"]')
const plan=(p,id)=>card(p,id).locator('a[href="/trips/new?from=post"]')
const story=['Tam Cốc','Cà phê Tùng','Hồ Xuân Hương']
const reasons=['Nhìn lúa chín','Đọc sách','Dạo quanh hồ']
const own=async (p,name)=>{
 await btn(p,new RegExp('Chi tiết .*'+name)).click()
 await p.locator('summary').filter({hasText:'Ghi chú'}).last().click()
 await btn(p,'Chỉ mình tôi').click()
 return textBox(p,'Chỉ mình tôi').inputValue()
}
export default async function storyplan(lab,widths=[1536,390]){
 const f=await posts(lab)
 const rows=[]
 const peer=await client(lab,1),owner=await client(lab,0)
 try{
  for(const width of widths){
   const p=await lab.open({width,height:width===390?844:699,mobile:width===390,clock})
   const q=await lab.open({clock})
   const row={width,rounds:[]}
   rows.push(row)
   try{
    const list=await fill(p,lab)
    const a=plan(p,f.ids[0])
    await a.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
    const rect=await a.boundingBox()
    await p.clock.fastForward(1300)
    await a.click()
    await see(p,'Chỉ sao chép địa điểm')
    await see(p,'1/1')
    await btn(p,'Về bài viết').click()
    await p.waitForFunction(id=>document.activeElement?.closest('[data-feed-id]')?.dataset.feedId===id,f.ids[0])
    const ids=await p.locator('.tm-feed [data-feed-id][data-component=social-post]').evaluateAll(es=>es.map(e=>e.dataset.feedId))
    assert.deepEqual(ids,list)
    const delta=(await a.boundingBox()).y-rect.y
    assert(Math.abs(delta)<=4,delta+'px')
    row.anchor={delta,pos:list.indexOf(f.ids[0])+1}
    await lab.login(q,1)
    for(const i of [1,0]){
     if(i===0){
      await p.goto('/community')
      await p.locator('.tm-feed [data-feed-id]').first().waitFor()
      if(!(await card(p,f.ids[i]).count()))await btn(p,'Tải thêm').click()
     }
     const id=f.ids[i]
     await plan(p,id).click()
     await see(p,'Chỉ sao chép địa điểm')
     const places=f.records[i].placeIds
     await see(p,places.length+'/'+places.length)
     await p.locator('.tm-stop-reasons summary').click()
     const annotations=new Map()
     for(let j=0;j<places.length;j++){
      await textBox(p,'Ghi chú riêng · '+story[i+j]).fill(reasons[i+j])
      annotations.set(places[j],reasons[i+j])
     }
     await lab.shot(p,'reason-'+width+'-'+i)
     const writes=[]
     const intercept=async r=>{
      if(r.request().method()!=='POST')return r.continue()
      const res=await r.fetch()
      const reply=await res.json()
      writes.push({body:r.request().postDataJSON(),status:res.status(),id:reply.id})
      if(i===1&&writes.length===1&&res.ok())return r.abort('failed')
      return r.fulfill({response:res})
     }
     await p.route('**/v1/trips',intercept)
     await btn(p,'Tạo chuyến đi').click()
     if(i===1){
      const resume=btn(p,'Tiếp tục tạo chuyến')
      await resume.waitFor()
      await p.reload()
      await resume.click()
     }
     await p.waitForURL('**/trips/*/planner*')
     await p.unroute('**/v1/trips',intercept)
     assert.equal(writes.length,i+1)
     assert.deepEqual(writes[0],writes.at(-1))
     const {id:trip,body}=writes[0]
     const root=lab.db.doc('beta2Trips/'+trip)
     const planState=(await root.collection('plans').doc('current').get()).data()
     assert.deepEqual(planState.activities.map(a=>a.placeId),places)
     assert.equal(planState.revision,1)
     if(width===1536&&i===1)await (await import('./backup.mjs')).testRestore(lab,owner,body,trip)
     const shared=await owner('/v1/trips/'+trip)
     const my=await owner('/v1/trips/'+trip+'/private')
     for(const stop of shared.activities)assert.equal(my.stopNotes[stop.id],annotations.get(stop.placeId))
     assert(!JSON.stringify(shared).includes(f.records[i].body))
     assert(!JSON.stringify(shared).includes(f.ids[i]))
     for(const text of annotations.values())assert(!JSON.stringify(shared).includes(text))
     // Test-only membership, no invitation is sent.
     await root.collection('grants').doc('beta2-demo-companion').create({role:'COMPANION',state:'ACTIVE',expiresAt:null,epoch:0,inviteId:lab.hash(trip).slice(0,32)})
     assert.deepEqual((await peer('/v1/trips/'+trip+'/private')).stopNotes,{})
     await q.goto('/trips/'+trip+'/planner')
     await see(q,story[i])
     assert(!(await q.locator('body').innerText()).includes(reasons[i]))
     await root.collection('grants').doc('beta2-demo-companion').update({role:'EDITOR',epoch:1})
     await q.reload()
     assert.equal(await own(q,story[i]),'')
     await f.update(i,{withdrawn:true})
     await p.reload()
     assert.equal(await own(p,story[i]),reasons[i])
     await lab.shot(p,'retained-'+width+'-'+i)
     await f.update(i,{withdrawn:false})
     const input={...body,operationId:lab.hash(trip+'wrong').slice(0,20),
      postPlaces:{...body.postPlaces,privateNotes:[{placeId:'absent',text:'Sai đích'}]}}
     await owner('/v1/trips',input,'POST',422)
     input.operationId=lab.hash(trip+'dup').slice(0,20)
     input.postPlaces.privateNotes=Array(2).fill(body.postPlaces.privateNotes[0])
     await owner('/v1/trips',input,'POST',422)
     row.rounds.push({trip,places,writes:writes.length,revision:planState.revision,private:Object.keys(my.stopNotes).length})
     await lab.save('story',rows)
    }
    await p.goto('/community')
    await p.locator('.tm-feed [data-feed-id]').first().waitFor()
    const src=card(p,f.ids[1])
    if(!await src.count())await btn(p,'Tải thêm').click()
    await plan(p,f.ids[1]).click()
    await see(p,'2/2')
    await f.update(1,{visibility:'followers'})
    await owner('/v1/posts/'+f.ids[1],null,'GET',404)
    await btn(p,'Về bài viết').click()
    await p.locator('.tm-feed [data-feed-id]').first().waitFor()
    if(await btn(p,'Tải thêm').isVisible())await btn(p,'Tải thêm').click()
    await p.locator('.tm-feed [data-feed-id]').nth(22).waitFor()
    assert.equal(await src.count(),0)
    // Entry 22 starts with the full text of entry 2. Compare whole paragraphs and IDs.
    assert(!(await p.locator('.tm-post-body').allTextContents()).includes(f.records[1].body))
    const revoked=p.waitForResponse(r=>r.url().includes('/v1/posts/'+f.ids[1])&&r.status()===404)
    await p.goForward()
    await revoked
    assert.equal(await p.locator('.tm-stop-reasons').count(),0)
    await f.update(1,{visibility:'public'})
    row.revoked=true
    await lab.save('story',rows)
   }catch(e){
    await lab.shot(p,'error')
    await lab.save('attempt',{row,owner:(await p.locator('body').innerText()).slice(-420),peer:(await q.locator('body').innerText()).slice(-300)})
    throw e
   }finally{await p.context().close();await q.context().close()}
  }
 }finally{await f.undo()}
 return rows.map(r=>r.anchor)
}
