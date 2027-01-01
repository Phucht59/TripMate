// Q08. A local post using the two places and intentions from the brief.
// A shared itinerary must not publish either the source or the reader's notes.
import assert from 'node:assert/strict'
import {clock} from '../qa96/fixture.mjs'
import {btn,see,textBox} from '../qa96/finance.mjs'
import {posts,load} from '../qa96/posts.mjs'
import {client} from '../qa96/client.mjs'

export default async function storyGoals(lab){
 const fixture=await posts(lab,{count:1}),rows=[]
 const placeIds=['vn-ca-phe-tung','da-lat']
 const names=['Cà phê Tùng','Hồ Xuân Hương']
 const goals=['Đọc sách, mang theo cuốn đang đọc','Đi dạo một vòng hồ']
 const body='Sáng ở Đà Lạt, mình ghé Cà phê Tùng đọc sách rồi đi dạo bên Hồ Xuân Hương.'
 try{
  await fixture.update(0,{body,placeIds})
  const owner=await client(lab,0)
  for(const [width,height] of [[390,844],[1536,699]]){
   const p=await lab.open({width,height,clock,mobile:width<900})
   const row={width,height,body,placeIds,goals}
   rows.push(row)
   try{
    await lab.login(p,0)
    await load(p)
    const first=p.locator('.tm-feed [data-component=social-post][data-feed-id]').first()
    await see(first,body)
    assert.equal(await first.getAttribute('data-feed-id'),fixture.ids[0])
    await lab.shot(p,'intent-source-'+width)
    await first.locator('a[href="/trips/new?from=post"]').click()
    await see(p,'Chỉ sao chép địa điểm')
    await see(p,'2/2')
    await p.locator('.tm-stop-reasons summary').click()
    row.prefill=[]
    for(const [i,name] of names.entries()){
     const note=textBox(p,'Ghi chú riêng · '+name)
     row.prefill.push(await note.inputValue())
     await note.fill(goals[i])
    }
    assert.deepEqual(row.prefill,['',''])
    await lab.shot(p,'intent-choice-'+width)
    const committed=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips'&&r.request().method()==='POST')
    await btn(p,'Tạo chuyến đi').click()
    const response=await committed
    assert(response.ok())
    const {id}=await response.json()
    await p.waitForURL('**/trips/*/planner*')
    const path='/v1/trips/'+id
    const shared=await owner(path)
    const mine=await owner(path+'/private')
    row.order=shared.activities.map(a=>a.placeId)
    assert.deepEqual(row.order,placeIds)
    row.privateNotes=shared.activities.map(a=>mine.stopNotes[a.id])
    assert.deepEqual(row.privateNotes,goals)
    for(const text of [body,...goals,fixture.ids[0]])assert(!JSON.stringify(shared).includes(text))
    row.sharedClean=true
    await p.reload()
    await btn(p,/Chi tiết .*Cà phê Tùng/).click()
    await p.locator('summary').filter({hasText:'Ghi chú'}).last().click()
    await btn(p,'Chỉ mình tôi').click()
    assert.equal(await textBox(p,'Chỉ mình tôi').inputValue(),goals[0])
    await lab.shot(p,'intent-reopen-'+width)
    row.reopened=true
   }catch(e){await lab.shot(p,'intent-fail-'+width);throw e}
   finally{await lab.save('story-goals',rows);await p.context().close()}
  }
 }finally{await fixture.undo()}
}
