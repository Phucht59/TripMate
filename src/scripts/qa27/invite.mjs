import assert from 'node:assert/strict'
import {client} from '../qa96/client.mjs'
import {clock,generate} from '../qa96/fixture.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {record,shared} from './january.mjs'
export default async function run(lab){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 const log=[]
 const actor=4
 const [owner,recipient,other]=await Promise.all([0,actor,3].map(i=>client(lab,i)))
 const uid=(await lab.auth.getUserByEmail((await lab.credentials(actor)).email)).uid
 const handle=(await lab.db.doc('beta2Accounts/'+uid).get()).get('handle')
 for(const role of ['VIEWER','COMPANION'])for(const [width,height] of [[390,844],[1536,699]]){
  const t=await generate(lab,lab.run+'invite'+width+role)
  const api='/v1/trips/'+t.id
  const p=await lab.open({width,height,clock,mobile:width<1000})
  const row={width,role}
  log.push(row)
  try{
   const op=lab.hash('invite'+width+role).slice(0,20)
   const input={operationId:op,handle,role}
   const {id}=await owner(api+'/invites',input)
   const link='/invites/'+id
   assert.equal((await owner(api+'/invites',input)).id,id)
   await recipient(api,null,'GET',404)
   await other('/v1'+link,null,'GET',404)
   const find=async()=> (await recipient('/v1/notifications?mode=all')).items
   assert((await find()).some(x=>x.href===link))
   row.before=true
   await lab.login(p,actor)
   await p.goto('/notifications')
   const notice=p.locator('article.tm-notice-row').filter({has:p.locator('a[href="'+link+'"]')})
   await btn(notice,'Chấp nhận').waitFor()
   const terms=notice.locator('.tm-invitation-terms')
   await see(terms,role==='VIEWER'?'Chỉ xem · Không xem sổ nhóm':'Bạn đồng hành')
   const sender=(await lab.db.doc('beta2Accounts/'+t.users[0]).get()).get('displayName')
   assert(sender && (await terms.innerText()).includes(sender+' · Hạn '))
   row.terms=true
   await lab.shot(p,'notice-'+role+'-'+width)
   await btn(notice,'Chấp nhận').click()
   await p.waitForURL('**'+t.url)
   await see(p,'Cà phê Tùng')
   assert((await find()).some(n=>n.href===t.url))
   const change=async role=>{
    const member=(await owner(api+'/members')).items.find(m=>m.uid===uid)
    await owner(api+'/members/'+uid,{role,grantVersion:member.grantVersion},'PUT')
   }
   const cmd={action:'set-time-lock',operationId:lab.hash(t.id+'update').slice(0,20),baseRevision:1,stopId:(await t.read()).activities[0].id,locked:true}
   await recipient(api+'/apply',cmd,'POST',403)
   if(role==='VIEWER'){
    await recipient(api+'/expenses',null,'GET',404)
    await recipient(api+'/expenses/overview',null,'GET',404)
    const res=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith(api+'/copy'))
    await btn(p,'Sao chép thành chuyến của tôi').click()
    const {id}=await (await res).json()
    await p.waitForURL('**/trips/'+id+'/planner')
    await see(p,'Bản sao của tôi')
    const copy=await recipient('/v1/trips/'+id)
    assert.equal(copy.trip.title,t.trip.title+' · Bản sao của tôi')
    assert.equal(copy.role,'OWNER')
    assert.equal(copy.trip.startDate,t.trip.startDate)
    assert.equal((await recipient('/v1/trips/'+id+'/expenses')).items.length,0)
    assert.equal((await t.root.get()).get('title'),t.trip.title)
    await owner('/v1/trips/'+id,null,'GET',404)
    await lab.shot(p,'viewer-copy-'+width)
    await p.goto('/trips/'+id+'/expenses')
    await see(p,'Đặt ngân sách')
    assert.equal(await record(p,'42.000'),200)
    await p.reload()
    await see(p,/42\.000/)
    assert.deepEqual(await shared({root:lab.db.doc('beta2Trips/'+id)}),{amounts:[42000],total:42000})
    assert.equal((await t.root.collection('expenses').get()).size,0)
    row.copyAmount=42000
    row.independent=true
    await p.goto(t.url)
    await see(p,'Cà phê Tùng')
   }
   await change('EDITOR')
   await p.reload()
   await btn(p,/Chi tiết 09:15/).waitFor()
   const updated=await recipient(api+'/apply',cmd)
   assert.equal(updated.revision,2)
   row.locked=(await t.read()).activities[0].timeLocked
   assert(row.locked)
   await change(null)
   await p.reload()
   await see(p,'Chuyến đi không còn khả dụng')
   await recipient(api,null,'GET',404)
   await recipient(api+'/expenses',null,'GET',404)
   await recipient(api+'/apply',cmd,'POST',404)
   await recipient(api+'/preparation',null,'GET',404)
   await owner(api+'/apply',{...cmd,operationId:lab.hash(t.id+'after').slice(0,20),baseRevision:2,locked:false})
   assert(!(await t.read()).activities[0].timeLocked)
   await p.reload()
   await see(p,'Chuyến đi không còn khả dụng')
   assert(!(await p.locator('main').innerText()).includes('Cà phê Tùng'))
   row.revoked=true
   await lab.shot(p,'blocked-'+width)
  }catch(e){await lab.shot(p,'invite-error');throw e}
  finally{await lab.save('invite',log);await p.context().close()}
 }
}
