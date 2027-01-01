import assert from 'node:assert/strict'
import {client} from '../qa96/client.mjs'
import {generate} from '../qa96/fixture.mjs'
import {btn,see,textBox} from '../qa96/finance.mjs'

const clock='2027-01-01T07:15:00+07:00'
const today='2027-01-01', tomorrow='2027-01-02'

async function postFromUI(p,path,button){
 const [response]=await Promise.all([
  p.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===path),
  button.click()
 ])
 assert.equal(response.status(),200,path)
 return response.request().postDataJSON()
}

async function directory(call,path){
 const rows=[],seen=new Set()
 let cursor
 do{
  const page=await call(path+(cursor?(path.includes('?')?'&':'?')+'cursor='+encodeURIComponent(cursor):''))
  rows.push(...page.items)
  cursor=page.nextCursor
  assert(!seen.has(cursor),'Repeated page cursor')
  seen.add(cursor)
 }while(cursor)
 return rows
}

async function searchTrips(p,title,control,allowed){
 await p.goto('/trips')
 const list=p.locator('.tm-trip-groups')
 await see(list,control)
 await btn(p,'Tìm chuyến đi').click()
 const query=textBox(p,'Tìm chuyến đi')
 await query.fill(title)
 if(allowed)await see(list,title)
 else{
  await see(p,'Chưa tìm thấy chuyến phù hợp.')
  assert.equal(await list.locator('h3').count(),0)
 }
 await query.fill(control)
 await see(list,control)
 assert(!(await list.innerText()).includes(title))
 await query.fill(title)
 if(allowed)await see(list,title)
 else await see(p,'Chưa tìm thấy chuyến phù hợp.')
}

function exclude(value,...markers){
 const raw=JSON.stringify(value)
 for(const marker of markers)assert(!raw.includes(marker),'Unexpected access to '+marker)
}

async function journey(lab,p,r,{owner,guest,peer,uid,profile,peerProfile}){
 const suffix=lab.run+'-'+r.width
 const number=lab.hash(suffix).slice(0,6)
 const title='Hẹn bên hồ '+number
 const control='Ngày ở Huế '+number
 const t=await generate(lab,'team-loop-'+suffix,{start:today,trip:{title,endDate:tomorrow}})
 const id=key=>lab.hash(t.id+'/'+key).slice(0,20)
 const api='/v1/trips/'+t.id
 const tasks=api+'/team-tasks',rounds=api+'/rounds'
 const notify=()=>directory(guest,'/v1/notifications?mode=all')
 const tripList=()=>directory(guest,'/v1/trips?totals=shared')
 const invite=async key=>(await owner(api+'/invites',{operationId:id(key),handle:profile.handle,role:'COMPANION'})).id
 const role=async role=>{
  const m=(await owner(api+'/members')).items.find(item=>item.uid===uid)
  assert(m?.grantVersion)
  await owner(api+'/members/'+uid,{role,grantVersion:m.grantVersion},'PUT')
  return m.grantVersion
 }
 const shot=name=>lab.shot(p,'team-loop-'+name+'-'+r.width)
 r.stage='invitation'
 // Keep an authorized result in the same list even when the shared trip vanishes.
 const own=await guest('/v1/trips',{title:control,destination:'Huế',timezone:t.trip.timezone,
  operationId:id('control'),startDate:null,endDate:null,savedPlaceIds:[]})
 const first=await invite('first')
 await guest(api,null,'GET',404)
 await lab.login(p,4)
 await p.goto('/notifications')
 const notice=p.locator('article.tm-notice-row').filter({has:p.locator('a[href="/invites/'+first+'"]')})
 await btn(notice,'Chấp nhận').click()
 await p.waitForURL('**'+t.url)
 await see(p,'Cà phê Tùng')
 assert.equal((await guest(api)).role,'COMPANION')
 await role('EDITOR')
 const plan=await guest(api)
 assert.equal(plan.role,'EDITOR')
 await searchTrips(p,title,control,true)
 await shot('authorized')
 r.accepted={trip:t.id,roles:['COMPANION','EDITOR'],search:true}

 r.stage='task'
 const assignment=async (key,name,assignee,revision)=>{
  const matches=(await owner(tasks)).members.filter(m=>m.name===assignee.displayName)
  assert.equal(matches.length,1)
  const taskId='task-'+id(key)
  await owner(tasks,{action:'assign',expected:'initial',taskId,operationId:id(key+'-assign'),
   title:name,baseRevision:revision,member:matches[0].id,daysBefore:0})
  return taskId
 }
 const taskName='Đặt bàn sát hồ '+number
 const taskId=await assignment('booking',taskName,profile,plan.trip.revision)
 const task=async call=>(await call(tasks+'?taskId='+taskId)).items[0]
 assert((await task(guest)).mine)
 const taskNotice=(await notify()).find(n=>n.taskId===taskId)
 assert.equal(taskNotice?.href,t.url+'?tasks=1')
 assert.equal(taskNotice.schedule.tripId,t.id)
 await p.goto('/notifications')
 const deepLink=p.locator('article.tm-notice-row a[href="'+taskNotice.href+'"]').filter({hasText:taskName})
 await deepLink.click()
 await p.waitForURL(url=>url.pathname===t.url && url.searchParams.get('tasks')==='1')
 const detail=p.locator('.tm-team-assignment').filter({hasText:taskName})
 await see(detail,profile.displayName)
 await shot('assignment')
 const completion=await postFromUI(p,tasks,btn(detail,'Đánh dấu đã xong'))
 assert.equal(completion.taskId,taskId)
 assert.equal(completion.done,true)
 await btn(detail,'Mở lại việc').waitFor()
 const completed=await task(owner)
 assert(completed.done)
 assert(!(await notify()).some(n=>n.taskId===taskId))
 // Leave an active reminder behind. Revocation must also redact the old pointer.
 await owner(tasks,{action:'done',taskId,expected:completed.version,done:false,operationId:id('reopen')})
 const active=(await notify()).find(n=>n.taskId===taskId)
 assert.equal(active?.href,taskNotice.href)
 r.task={taskId,openedViaNotice:true,completedByRecipient:true,noticeRestored:true}

 r.stage='private-skip'
 const skip={action:'skip-today',operationId:id('skip'),baseRevision:plan.trip.revision,date:today,stopId:plan.activities[0].id}
 await guest(api+'/apply',skip)
 assert((await guest(api+'/private')).skipped.some(item=>item.operationId===skip.operationId))
 for(const call of [owner,peer]){
  assert(!(await call(api+'/private')).skipped?.some(item=>item.stopId===skip.stopId))
  assert((await call(api)).activities.some(item=>item.id===skip.stopId))
 }
 r.skipIsPrivate=true

 r.stage='ballot'
 const setup={kind:'activity',options:['Đi thuyền','Đi bộ'],multiple:false,suggestions:false,
  start:tomorrow,end:tomorrow,days:1,deadline:Date.parse('2027-01-01T22:00:00+07:00')}
 await owner(rounds,{operationId:id('draft'),action:'draft',setup,expected:(await owner(rounds)).version})
 await owner(rounds,{operationId:id('open'),action:'open',expected:(await owner(rounds)).version})
 const initial=(await guest(rounds)).round
 assert(initial.eligible)
 assert.equal(initial.total,3)
 assert.deepEqual(initial.counts,[0,0])
 await p.goto(t.url+'?round=1')
 const poll=p.locator('.tm-round-dialog')
 await btn(poll,'Bỏ phiếu và chọn ngày rảnh').click()
 await poll.getByRole('radio',{name:'Đi thuyền'}).check()
 await btn(poll,/Thêm khoảng rảnh/).click()
 for(const field of ['freeStart','freeEnd'])await poll.locator('input[name="'+field+'"]').fill(tomorrow)
 const answer=await postFromUI(p,rounds,btn(poll,'Gửi phiếu'))
 assert.equal(answer.action,'answer')
 assert.equal(answer.round,initial.id)
 assert.deepEqual(answer.answer.choices,[0])
 await btn(poll,'Đổi phiếu').waitFor()
 await see(poll,'1/3 người đã trả lời')
 await shot('voted')
 await guest(rounds,answer)
 await guest(rounds,{...answer,operationId:id('stale-answer')},'POST',409)
 assert.deepEqual((await guest(rounds)).round.mine.free,[{start:tomorrow,end:tomorrow}])
 // A second vote is a positive control. Losing one grant must not reset the poll.
 const peerPoll=(await peer(rounds)).round
 await peer(rounds,{action:'answer',operationId:id('peer-vote'),expected:peerPoll.expected,round:peerPoll.id,
  answer:{choices:[1],free:[],busy:[],maxDays:1,weekend:false,budget:null}})
 const counted=(await owner(rounds)).round
 assert.deepEqual(counted.counts,[1,1])
 assert.equal(counted.dates[0].available,1)
 assert.equal(counted.mine,null)
 assert.equal(counted.missing.length,1)
 r.vote={before:initial.counts,after:counted.counts,retryCountedOnce:true,staleVersion:409}

 r.stage='share'
 const room=(await owner('/v1/inbox',{tripId:t.id})).id
 const chat='/v1/inbox/'+room, messages=chat+'/messages'
 const member=async(handle,enabled)=>{
  const {grantVersion}=await owner(chat)
  assert(grantVersion)
  await owner(chat+'/members/'+handle,{enabled,grantVersion},'PUT')
 }
 await member(peerProfile.handle,true)
 await member(profile.handle,true)
 const share=(key,text,linked=true)=>({operationId:id(key),messageId:id(key+'-message'),text,
  attachment:linked?{type:'trip',id:t.id}:null})
 const initialMessage=share('itinerary','Cùng xem lịch nhé')
 const receipt=await owner(messages,initialMessage)
 const before=(await guest(messages)).items.find(m=>m.id===receipt.id)
 assert.equal(before.attachment.href,t.url)
 assert.equal(before.attachment.title,title)
 const roomPath='/inbox/'+room
 assert((await notify()).some(n=>n.href===roomPath))
 await p.goto('/notifications')
 await p.locator('article.tm-notice-row a[href="'+roomPath+'"]').first().click()
 await p.waitForURL('**'+roomPath)
 const log=p.getByRole('region',{name:'Tin nhắn'})
 const bubble=log.locator('[data-message-id="'+receipt.id+'"]')
 await see(bubble.locator('a[href="'+t.url+'"]'),title)
 const heading=p.locator('.tm-inbox-conversation-heading')
 await see(heading,title)
 await heading.locator('.tm-vote-open').waitFor()
 await shot('trip-link')
 r.share={messageId:receipt.id,openedFromNotice:true,visible:true}

 r.stage='revoke-trip'
 // Keep this same chat document alive while the trip grant changes.
 const documentStart=await p.evaluate(()=>performance.timeOrigin)
 const oldGrant=await role(null)
 const after=(await owner(rounds)).round
 assert.equal(after.total,2)
 assert.deepEqual(after.counts,[0,1])
 assert.equal(after.dates[0].available,0)
 r.vote.afterRevoke=after.counts
 r.vote.available=[counted.dates[0].available,after.dates[0].available]
 const stopName='Bến riêng phía đông '+number
 const newTask='Giữ chìa khóa '+number
 // Rescheduling an existing stop sends a real schedule notice to current contributors.
 const edit=await owner(api+'/apply',{action:'save-stop',stopId:plan.activities[1].id,operationId:id('new-plan'),
  baseRevision:plan.trip.revision,privateNote:'',fields:{title:stopName,location:stopName,placeId:null,
   date:today,time:'14:30',dayIndex:null,sharedNote:''}})
 assert((await peer(api)).activities.some(stop=>stop.title===stopName))
 const extraTask=await assignment('keys',newTask,peerProfile,edit.revision)
 assert((await peer(tasks)).items.some(item=>item.id===extraTask && item.mine))
 const peerNotices=await directory(peer,'/v1/notifications?mode=all')
 assert(peerNotices.some(n=>n.taskId===extraTask))
 assert(peerNotices.some(n=>n.schedule?.tripId===t.id && n.label.includes(stopName)))
 const denied=[api,api+'/private',tasks,tasks+'?taskId='+extraTask,rounds,'/v1/invites/'+first]
 for(const path of denied)await guest(path,null,'GET',404)
 for(const [path,command] of [[tasks,completion],[rounds,answer],[api+'/apply',skip]])await guest(path,command,'POST',404)
 const notices=await notify()
 const stale=notices.find(n=>n.id===active.id)
 if(stale)assert(!stale.href && !stale.taskId && !stale.schedule)
 exclude(notices,t.url,title,taskName,stopName,newTask,extraTask)
 const authorized=await tripList()
 assert(authorized.some(item=>item.id===own.id && item.available))
 assert(!authorized.some(item=>item.id===t.id && item.available))
 exclude(authorized,title,stopName,newTask)
 const stillChat=await guest(chat)
 assert.equal(stillChat.title,'Nhóm chuyến đi')
 assert(!stillChat.tripId)
 await guest(messages,share('forward','Chia sẻ lại'),'POST',404)
 // Independently authorize the room metadata. In the competing order,
 // deliver the reply before the existing unread check can finish.
 const reply='Mình vẫn ở trong nhóm '+r.width
 const respond=async()=>{
  await textBox(p,'Tin nhắn').fill(reply)
  await postFromUI(p,messages,btn(p,'Gửi'))
  await see(log,reply)
 }
 const freshRoom=url=>url.pathname===chat && url.searchParams.get('unread')==='1'&&!url.searchParams.has('pinOrder')
 const ready=Promise.withResolvers(),release=Promise.withResolvers()
 if(r.earlyReply){
  await p.route(freshRoom,async route=>{
   const response=await route.fetch()
   const data=await response.json()
   ready.resolve(data)
   await release.promise
   await route.fulfill({response})
  },{times:1})
 }
 const check=p.waitForResponse(res=>{
  const url=new URL(res.url())
  return freshRoom(url) && res.ok()
 }).catch(()=>null)
 const directoryCheck=p.waitForResponse(res=>new URL(res.url()).pathname==='/v1/inbox'&&res.ok()).catch(()=>null)
 const update=await owner(messages,share('changed','Có cập nhật lịch'))
 const roomData=(await guest(messages)).items
 for(const ref of [receipt.id,update.id]){
  assert.deepEqual(roomData.find(m=>m.id===ref)?.attachment,{available:false})
 }
 exclude(roomData,t.id,title,stopName,newTask)
 const incoming=log.locator('[data-message-id="'+update.id+'"]')
 await see(incoming,'Nội dung này hiện không khả dụng.')
 if(r.earlyReply){
  try{
   const data=await Promise.race([ready.promise,check.then(()=>null)])
   assert(data&&!data.tripId&&data.title==='Nhóm chuyến đi')
   await respond()
   r.answeredBeforeProjection=true
   await shot('held')
  }finally{release.resolve()}
 }
 const result=await check
 assert(result,'Incoming permission check was lost')
 const projection=await result.json()
 assert(!projection.tripId&&projection.title==='Nhóm chuyến đi')
 await see(heading,projection.title)
 r.refreshed={roomAuthorized:true,tripAbsent:true,oldHeader:(await heading.innerText()).includes(title),
  tripActions:await heading.locator('.tm-vote-open').count()}
 await shot('fresh-reply')
 assert.equal(r.refreshed.oldHeader,false)
 assert.equal(r.refreshed.tripActions,0)
 // The chat stream remains connected. Inspect the actual refreshed list.
 const directoryResult=await directoryCheck
 assert(directoryResult,'No refreshed directory')
 const refreshedRoom=(await directoryResult.json()).items.find(item=>item.id===room)
 assert(refreshedRoom&&!refreshedRoom.tripId&&refreshedRoom.title===projection.title)
 r.refreshed.directory=true
 exclude(await p.locator('body').innerText(),title,newTask,stopName)
 assert.equal(await heading.locator('.tm-vote-open').count(),0)
 await shot('reconciled')
 if(!r.earlyReply)await respond()
 await see(bubble,'Nội dung này hiện không khả dụng.')
 await see(log.locator('[data-message-id="'+update.id+'"]'),'Nội dung này hiện không khả dụng.')
 assert.equal(await log.locator('a[data-kind=trip]').count(),0)
 exclude(await log.innerText(),title,stopName,newTask)
 exclude(await p.locator('main').innerText(),stopName,newTask)
 assert.equal(await p.evaluate(()=>performance.timeOrigin),documentStart)
 assert((await owner(messages)).items.some(item=>item.text===reply))
 await shot('redacted')
 r.tripRevoked={deniedReads:denied.length,deniedRetries:3,oldAndNewLinksHidden:true,
  scheduleRedacted:true,replyStillAllowed:true,sameDocument:true,
  oldTitleInHeader:(await p.locator('.tm-inbox-conversation-heading').innerText()).includes(title)}
 await searchTrips(p,title,control,false)
 await shot('search-revoked')
 r.tripRevoked.search=true

 r.stage='revoke-room'
 await member(profile.handle,false)
 const last=await owner(messages,share('last','Nhóm mình đổi giờ gặp '+r.width,false))
 assert((await peer(messages)).items.some(item=>item.id===last.id))
 await guest(chat,null,'GET',404)
 await guest(messages,null,'GET',404)
 await guest(messages,share('after-room','Còn ai không?',false),'POST',404)
 assert(!(await notify()).some(n=>n.href===roomPath))
 assert(!(await directory(guest,'/v1/inbox?box=main')).some(item=>item.id===room))
 r.chatRevoked={peerReceived:true,read:404,send:404,noticeHidden:true}

 r.stage='rejoin'
 const second=await invite('second')
 assert.notEqual(first,second)
 assert.equal((await guest('/v1/invites/'+second+'/accept',{},'POST')).id,t.id)
 const newGrant=(await owner(api+'/members')).items.find(item=>item.uid===uid)?.grantVersion
 assert(newGrant && newGrant!==oldGrant)
 const again=(await guest(rounds)).round
 assert.equal(again.id,initial.id)
 assert(!again.eligible && again.mine===null)
 assert.deepEqual(again.counts,[0,1])
 await guest(rounds,{...answer,operationId:id('new-grant-vote')},'POST',403)
 const prior=await task(guest)
 assert(!prior.mine && !prior.assignee && !prior.done)
 await guest(tasks,{...completion,operationId:id('new-grant-task'),expected:prior.version},'POST',403)
 assert(!(await notify()).some(n=>n.taskId===taskId || n.href===roomPath))
 await guest(messages,null,'GET',404)
 await guest('/v1/invites/'+first,null,'GET',404)
 await p.goto(t.url+'?round=1')
 await see(poll,'1/2 người đã trả lời')
 assert.equal(await btn(poll,/Bỏ phiếu và chọn ngày rảnh|Đổi phiếu/).count(),0)
 await shot('new-grant')
 r.rejoined={differentGrant:true,oldVoteExcluded:true,counts:again.counts,oldAssignmentBlocked:true,chatStillDenied:true}
 r.stage='complete'
}

export default async function teamLoop(lab,earlyReply=false){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829')
 const [owner,guest,peer]=await Promise.all([0,4,1].map(i=>client(lab,i)))
 const account=async i=>(await lab.auth.getUserByEmail((await lab.credentials(i)).email)).uid
 const [uid,peerUid]=await Promise.all([account(4),account(1)])
 const profile=(await lab.db.doc('beta2Accounts/'+uid).get()).data()
 const peerProfile=(await lab.db.doc('beta2Accounts/'+peerUid).get()).data()
 const rows=[]
 lab.visitTime(clock)
 try{
  for(const [width,height] of [[390,844],[1536,699]]){
   const p=await lab.open({width,height,mobile:width<900,clock})
   const row={width,height,earlyReply}
   rows.push(row)
   try{await journey(lab,p,row,{owner,guest,peer,uid,profile,peerProfile})}
   catch(error){await lab.shot(p,'team-loop-error-'+width);throw error}
   finally{await lab.save(earlyReply?'team-race':'team-loop',rows);await p.context().close()}
  }
 }finally{lab.visitTime(null)}
 return rows
}
