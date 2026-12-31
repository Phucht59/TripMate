import assert from 'node:assert/strict'
import {generate,clock} from './fixture.mjs'
import {client} from './client.mjs'
import {btn} from './finance.mjs'
import {compare} from './saved.mjs'
import {settle} from './layers.mjs'

export default async function audit(lab){
 const user=await client(lab,1)
 await user('/v1/saved/place/da-lat',{enabled:true},'PUT')
 const fixtures=[]
 for(let n=0;n<25;n++){
  const t=await generate(lab,lab.run+'long'+n,{trip:{title:'Chuyến số '+(n+1)+' đến Đà Lạt'}})
  const uid=t.users[1]
  const grant=t.root.collection('grants').doc(uid)
  const index=lab.db.doc('beta2Accounts/'+uid+'/trips/'+t.id)
  await grant.update({role:'EDITOR',epoch:1})
  await index.create({id:t.id,fromDay:t.trip.startDate,throughDay:t.trip.endDate})
  fixtures.push({...t,index,grant})
 }
 const output=[]
 const list=await user('/v1/trips')
 assert(list.nextCursor)
 const t=fixtures.find(f=>!list.items.some(i=>f.id===i.id))
 assert(t)
 try{
  for(const mode of ['unhinted','mobile','desktop','revoked']){
   const phone=mode==='mobile'||mode==='revoked'
   const p=await lab.open({clock,width:phone?390:1536,height:phone?844:699,mobile:phone})
   try{
    await lab.login(p,1)
    await p.goto('/saved')
    await compare(p,t)
    const current=await t.read()
    if(mode==='revoked')await t.grant.update({role:'VIEWER',epoch:2})
    let reads=0
    await p.route('**/v1/trips?preferred=*',r=>{
     const url=new URL(r.request().url())
     assert.equal(url.origin,lab.baseURL)
     assert.equal(url.searchParams.get('preferred'),t.id)
     reads++
     if(mode==='unhinted')url.searchParams.delete('preferred')
     return r.fallback({url:url.href})
    })
    const received=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips'&&r.status()===200)
    await p.locator('.tm-selection-bar button').first().click()
    const eligible=(await (await received).json()).items.some(e=>e.id===t.id&&e.available&&e.role==='EDITOR')
    const pick=p.locator('.tm-route-target select')
    const target=p.locator('.tm-compared-target')
    await pick.waitFor()
    await settle(p)
    const expected=mode==='mobile'||mode==='desktop'
    if(expected)await target.waitFor()
    const present=await target.isVisible()
    assert.equal(eligible,expected,mode)
    assert.equal(present,expected,mode)
    assert.equal(await pick.inputValue(),'')
    const option=pick.locator('option[value="'+t.id+'"]')
    assert.equal(await option.count(),expected?1:0)
    assert(reads>0)
    if(present){
     assert((await target.innerText()).includes(t.trip.title))
     await lab.shot(p,mode)
     const more=btn(p,'Tải thêm chuyến đi')
     const gap=await pick.evaluate(el=>el.getBoundingClientRect().left-el.parentElement.querySelector('span').getBoundingClientRect().right)
     assert(gap>=10,'Space between label and trip: '+gap)
     const extra=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips'&&new URL(r.url()).searchParams.has('cursor'))
     await more.click()
     await extra
     await settle(p)
     assert.equal(await option.count(),1)
     await target.click()
     assert.equal(await pick.inputValue(),t.id)
    }
    assert.deepEqual(await t.read(),current)
    output.push({mode,reads,present,eligible,autoSelected:false,revision:current.revision})
    await lab.save('long-list',output)
   }catch(e){
    await lab.shot(p,'error')
    await lab.save('attempt',{mode,text:(await p.locator('main').innerText()).slice(-410)})
    throw e
   }finally{await p.context().close()}
  }
 }finally{
  for(const f of fixtures)await f.index.delete()
 }
 return output
}
