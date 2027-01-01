import assert from 'node:assert/strict'
import {client} from '../qa96/client.mjs'
import {generate} from '../qa96/fixture.mjs'
import {openOptimize,routes,close} from '../qa96/travel.mjs'
import {btn} from '../qa96/finance.mjs'
const zone='Asia/Ho_Chi_Minh'
const day='2027-01-01'
const clock=day+'T14:59:00+07:00'
const morning=day+'T07:15:00+07:00'
const slots=['08:00','10:30','19:00','21:00']
const names=['Thủy Tạ','Hồ Xuân Hương','Cà phê chiều','Hồ buổi tối']
const sites=['vn-thuy-ta','da-lat','vn-ca-phe-tung','da-lat']
const key=(lab,s)=>lab.hash('e41/'+s).slice(0,20)
const placement=records=>records.map(r=>[r.id,r.title,r.placeId,r.time,!!r.timeLocked])
export async function create(lab,salt,options={},endDate=day){
 const points=sites.map((placeId,i)=>({
  placeId,id:key(lab,salt+i),date:day,dayIndex:null,time:slots[i],title:names[i],
  sharedNote:'',visit:{minutes:60},...options[i],
 }))
 const f=await generate(lab,'e41'+salt,{start:day,trip:{timezone:zone,endDate},first:points[0],second:points[1],extra:points.slice(2)})
 const ids=points.map(r=>r.id)
 const edit=(seq,revision=1)=>({action:'reorder-day',baseRevision:revision,operationId:key(lab,salt+seq),stopIds:[ids[0],ids[2],ids[1],ids[3]],times:slots,travelMinutes:[3,2,0]})
 return {...f,points,ids,edit,apply:'/v1/trips/'+f.id+'/apply',path:'/v1/trips/'+f.id}
}
export async function drive(p,places){
 const coffee=places[2].coordinates
 const seconds=({locations:[a,b]})=>a.lat===b.lat&&a.lon===b.lon?0:Math.abs(a.lat-coffee[0])<0.00001&&Math.abs(a.lon-coffee[1])<0.00001?120:180
 await routes(p,seconds)
 await p.route('**/sources_to_targets?json=*',r=>{
  const {sources,targets}=JSON.parse(new URL(r.request().url()).searchParams.get('json'))
  return r.fulfill({json:{sources_to_targets:sources.map(a=>targets.map(b=>({time:seconds({locations:[a,b]})})))}})
 })
}
// Record the actual response, including the unsafe result on the baseline.
export async function send(lab,account,path,body){
 const info=await lab.credentials(account)
 const r=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...info,returnSecureToken:true})})
 assert.equal(r.status,200)
 const response=await lab.app.request(path,{method:'POST',headers:{authorization:'Bearer '+(await r.json()).idToken,'content-type':'application/json'},body:JSON.stringify(body)})
 const data=await response.json()
 return {status:response.status,code:data.code,revision:data.revision}
}
export default async function e41(lab){
 const owner=await client(lab,0)
 const places=await Promise.all(sites.map(id=>owner('/v1/places/'+id)))
 const reader=await client(lab,1)
 const result={clock,zone,slots,scenarios:[]}
 const record=async row=>{result.scenarios.push(row);await lab.save('E41',result)}
 const local=await create(lab,'screen')
 lab.visitTime(clock)
 const a=await lab.open({clock}),b=await lab.open({width:390,height:844,mobile:true,clock,tz:'America/Los_Angeles'})
 try{
  await Promise.all([drive(a,places),drive(b,places)])
  await Promise.all([lab.login(a,0),lab.login(b,0)])
  for(const p of [a,b]){
   await p.goto(local.url)
   await btn(p,'Điều chỉnh ngày').waitFor()
   const dialog=await openOptimize(p)
   await dialog.locator('ol li').nth(3).waitFor({timeout:19000})
   const rows=await dialog.locator('ol li').allInnerTexts()
   const offered=await btn(dialog,'Áp dụng lịch').isVisible()
   const note=await dialog.innerText()
   const w=p.viewportSize().width
   await lab.shot(p,'E41-'+w)
   await record({case:'preview',w,offered,rows,explained:/đã qua|đã bắt đầu|đã đi|đã diễn ra/.test(note)})
   await close(dialog)
  }
 }finally{await a.context().close();await b.context().close()}
 for(const scenario of ['after','cross','completed','locked','current','past-target','without-legs','changed','unauthorized','future']){
  const f=await create(lab,scenario,scenario==='locked'?{1:{timeLocked:true}}:{})
  lab.visitTime(scenario==='after'||scenario==='past-target'||scenario==='without-legs'?clock:scenario==='current'?day+'T11:00:00+07:00':morning)
  if(scenario==='completed')await f.root.collection('private').doc(f.users[0]).set({ownerUid:f.users[0],visited:[f.ids[2]],stopNotes:{},reminders:[]})
  const intent=f.edit('intent')
  if(scenario==='changed')await owner(f.apply,{action:'set-time-lock',operationId:key(lab,'changed'),baseRevision:1,locked:true,stopId:f.ids[1]})
  if(scenario==='past-target'){intent.stopIds=f.ids;intent.times=['08:00','10:30','13:00','21:00'];intent.travelMinutes=[3,3,2]}
  if(scenario==='without-legs')delete intent.travelMinutes
  const before=await reader(f.path)
  if(scenario==='cross')lab.visitTime(day+'T10:30:00+07:00')
  const r=await send(lab,scenario==='unauthorized'?1:0,f.apply,intent)
  const after=await reader(f.path)
  const unchanged=before.trip.revision===after.trip.revision&&JSON.stringify(placement(before.activities))===JSON.stringify(placement(after.activities))
  await record({case:scenario,...r,unchanged,slots:placement(after.activities)})
  if(scenario==='future'){
   assert.equal(r.status,200)
   assert.deepEqual(after.activities.map(s=>s.id),intent.stopIds)
   await owner(f.apply,intent)
   await owner(f.apply,{action:'undo-order',operationId:key(lab,'undo'),baseRevision:2})
   const undo=await reader(f.path)
   assert.deepEqual(placement(undo.activities),placement(before.activities))
   assert.equal(undo.trip.revision,3)
   await record({case:'undo',verified:true})
  }
 }
 const bad=result.scenarios.filter(r=>r.case==='preview'?r.offered||!r.explained:r.case==='future'||r.case==='undo'?false:!r.unchanged||![409,403].includes(r.status))
 assert.deepEqual(bad.map(x=>x.case),[],'A locked or elapsed visit may never move during automatic planning')
}
