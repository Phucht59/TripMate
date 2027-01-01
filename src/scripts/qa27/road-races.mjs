import assert from 'node:assert/strict'
import {generate} from '../qa96/fixture.mjs'
import {btn} from '../qa96/finance.mjs'
import {client} from '../qa96/client.mjs'
import {database} from './expense-flow.mjs'
import {download,queue} from './e55.mjs'

const marker='Gửi vào sổ riêng'
export default async function roads(lab){
 const now=Date.now(),day=new Date(now+7*3600000).toISOString().slice(0,10)
 const t=await generate(lab,'two-roads',{start:day,trip:{endDate:day}})
 for(const uid of t.users.slice(0,2))
  await lab.db.doc('beta2Accounts/'+uid+'/trips/'+t.id).create({id:t.id,fromDay:day,throughDay:day})
 const a=await lab.open({offline:true}),ctx=a.context()
 const peer=await lab.open({width:390,height:844,mobile:true,offline:true})
 const result={sent:[]}
 const owner=await client(lab,0),member=await client(lab,1)
 const path='/v1/trips/'+t.id
 try{
  await Promise.all([lab.login(a,0),lab.login(peer,1)])
  await Promise.all([download(a,t),download(peer,t)])
  const peerGrant=(await member(path)).offlineGrant
  assert(peerGrant)
  await ctx.setOffline(true)
  await queue(a,3456)
  const b=await ctx.newPage()
  b.setDefaultTimeout(9000)
  await b.goto('/road.html')
  await b.getByText('Chờ gửi · 1').waitFor()
  await ctx.setOffline(false)
  const requests=[]
  let unblock
  const barrier=new Promise(res=>unblock=res)
  const intercept=async r=>{
   const req=r.request()
   if(req.method()!=='POST')return r.continue()
   const body=req.postDataJSON()
   requests.push(body)
   if(requests.length>=2)unblock()
   await barrier
   const response=await r.fetch()
   result.sent.push({status:response.status(),correlation:lab.hash(body.operationId).slice(0,10)})
   await r.fulfill({response}).catch(()=>{})
  }
  await ctx.route('**'+path+'/expenses',intercept)
  await Promise.all([btn(a,marker).click(),btn(b,marker).click()])
  await Promise.all([a,b].map(tab=>tab.getByText('Chờ gửi · 0').waitFor()))
  assert.equal(requests.length,2)
  assert.deepEqual(requests[0],requests[1])
  assert.equal((await database(t)).total,3456)
  result.dual=true
  await b.close()
  await ctx.setOffline(true)
  await queue(a,3456)
  await ctx.setOffline(false)
  await btn(a,marker).click()
  await a.getByText('Chờ gửi · 0').waitFor()
  assert.equal(requests.length,3)
  assert.notEqual(requests[2].operationId,requests[0].operationId)
  assert.deepEqual((await database(t)).rows,[3456,3456])
  result.distinct=true
  await owner(path+'/expenses',{...requests[0],originalAmount:4000},'POST',409)
  await member(path+'/expenses',{...requests[0],operationId:lab.hash('wrong').slice(0,20)},'POST',403)
  result.conflictingReplay=true
  const group=peer.context()
  await group.setOffline(true)
  await queue(peer,8765)
  const g=t.root.collection('grants').doc(t.users[1])
  const sends=[]
  peer.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/expenses'))sends.push(true)})
  await g.update({state:'REVOKED'})
  await group.setOffline(false)
  await peer.getByText(/Bản tải đã bị khóa/).waitFor()
  assert.equal(sends.length,0)
  assert.equal(await btn(peer,marker).count(),0)
  assert.doesNotMatch(await peer.locator('main').innerText(),/8.765|Hồ Xuân Hương/)
  await lab.shot(peer,'road-revoked')
  await g.update({state:'ACTIVE',role:'VIEWER',epoch:1})
  await member(path+'/expenses',{...requests[0],operationId:lab.hash('viewer').slice(0,20),offlineGrant:peerGrant},'POST',403)
  const peerOwn=t.root.collection('expensePrivate').doc(t.users[1])
  assert.equal((await peerOwn.collection('items').get()).size,0)
  result.revoked=true
  await ctx.setOffline(true)
  await a.clock.setFixedTime(new Date(now+25*3600000))
  await a.reload()
  await a.getByText(/^Bản tải đã hết hạn/).waitFor()
  assert.doesNotMatch(await a.locator('body').innerText(),/Hồ Xuân Hương/)
  await lab.shot(a,'road-expired')
  result.expired=true
  await ctx.setOffline(false)
  const switcher=await ctx.newPage()
  await switcher.goto('/settings')
  await btn(switcher,'Đăng xuất').click()
  await switcher.locator('.tm-settings-grid a[href="/auth"]').waitFor()
  await a.bringToFront()
  await a.getByText('Đăng nhập lại để mở bản đã tải.').waitFor()
  await lab.login(switcher,2)
  await a.bringToFront()
  await a.getByText(/^Chưa có bản tải cho tài khoản này/).waitFor()
  assert.doesNotMatch(await a.locator('main').innerText(),/Hồ Xuân Hương|3.456/)
  result.switched=true
 }catch(e){await lab.shot(a,'road-failure');await lab.shot(peer,'road-peer-failure');throw e}
 finally{await lab.save('road-races',result);await ctx.close();await peer.context().close()}
}
