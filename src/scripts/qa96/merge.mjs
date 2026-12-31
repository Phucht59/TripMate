import assert from 'node:assert/strict'
import {btn,see,textBox} from './finance.mjs'
import {posts} from './posts.mjs'
import {clock,generate} from './fixture.mjs'
import {fill} from './reading.mjs'
import {client} from './client.mjs'
export async function rangeTrip(lab,key,config={}){
 const trip=await generate(lab,key,config)
 await lab.db.doc('beta2Accounts/'+trip.users[0]+'/trips/'+trip.id).create({id:trip.id,fromDay:trip.trip.startDate,throughDay:trip.trip.endDate})
 return trip
}
export default async function check(lab,widths=[1536,390]){
 const fixture=await posts(lab)
 const owner=await client(lab,0),peer=await client(lab,1)
 const rows=[]
 try{
  for(const width of widths){
   const trip=await rangeTrip(lab,lab.run+'merge'+width,{second:{placeId:'ha-long',title:'Vịnh Hạ Long'}})
   const p=await lab.open({width,height:width===390?844:699,mobile:width<900,clock})
   const q=await lab.open({clock})
   try{
    await fill(p,lab)
    await lab.login(q,1)
    await p.locator('[data-feed-id="'+fixture.ids[1]+'"] a[href="/trips/new?from=post"]').click()
    await p.locator('.tm-route-target select').selectOption(trip.id)
    const repeat=p.getByRole('checkbox',{name:'Thêm lần ghé khác'})
    await repeat.check()
    await p.locator('.tm-stop-reasons summary').click()
    const cafe='Đọc sách',lake='Dạo quanh hồ'
    await textBox(p,'Ghi chú riêng · Cà phê Tùng').fill(cafe)
    await textBox(p,'Ghi chú riêng · Hồ Xuân Hương').fill(lake)
    if(width===390)await repeat.uncheck()
    for(const select of await p.locator('.tm-route-line select').all())await select.selectOption('1')
    const before=await trip.read()
    assert.equal(before.revision,1)
    await lab.shot(p,'review-'+width)
    const post=p.waitForRequest(r=>r.postData()?.includes('append-post'))
    await btn(p,'Thêm vào chuyến đi').click()
    const req=await post
    assert.equal((await req.response()).status(),200)
    assert.equal(req.postData().includes(lake),width!==390)
    await p.waitForURL('**/trips/'+trip.id+'/planner*')
    const after=await trip.read()
    assert.equal(after.revision,2)
    const added=after.activities.filter(a=>!before.activities.some(b=>a.id===b.id))
    const expected=width===390?['vn-ca-phe-tung']:['vn-ca-phe-tung','da-lat']
    assert.deepEqual(added.map(a=>a.placeId),expected)
    const path='/v1/trips/'+trip.id
    const notes=(await owner(path+'/private')).stopNotes
    assert.deepEqual(notes,Object.fromEntries(added.map(a=>[a.id,a.placeId==='da-lat'?lake:cafe])))
    assert.deepEqual((await peer(path+'/private')).stopNotes,{})
    for(const item of [after,(await trip.projection.get()).data(),await peer(path)])for(const term of [cafe,lake,fixture.ids[1]])assert(!JSON.stringify(item).includes(term))
    await fixture.update(1,{withdrawn:true})
    await q.goto(trip.url)
    await see(q,'Cà phê Tùng')
    assert(!(await q.locator('body').innerText()).includes(cafe))
    assert.equal(await q.getByRole('button',{name:/Chi tiết .*Cà phê Tùng/}).count(),0)
    await trip.root.collection('grants').doc(trip.users[1]).update({role:'EDITOR',epoch:1})
    for(const tab of [q,p]){
     await tab.goto(trip.url)
     await btn(tab,/Chi tiết .*Cà phê Tùng/).click()
     await tab.locator('summary').filter({hasText:'Ghi chú'}).last().click()
     await btn(tab,'Chỉ mình tôi').click()
     assert.equal(await textBox(tab,'Chỉ mình tôi').inputValue(),tab===q?'':cafe)
    }
    await lab.shot(p,'note-'+width)
    await fixture.update(1,{withdrawn:false})
    rows.push({width,added:expected,revision:after.revision,private:Object.keys(notes).length,peer:0})
    await lab.save('merge',rows)
   }catch(e){
    await lab.shot(p,'error')
    await lab.save('attempt',{text:(await p.locator('body').innerText()).slice(-500),peer:(await q.locator('body').innerText()).slice(-350)})
    throw e
   }finally{await p.context().close();await q.context().close()}
  }
 }finally{await fixture.undo()}
 return rows
}
