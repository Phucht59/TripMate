import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {ownerOf,newPlan,key,joinPlan} from './trip-fixture.mjs';

// §8.3 B. Follow the exact same comment pin from the group board through
// the forwarded post in chat. Sending the place independently could hide a
// broken comment or stale group reference.
export async function run({p,login,record,shot,dir}){
 const owner=await ownerOf(p);
 const title='Cuối tuần bên sông Hoài',note='Hẹn ở đầu phố trước giờ thắp đèn.';
 const plan=await newPlan(owner,{title,destination:'Hội An'});
 const member=await joinPlan(owner,login,plan.trip,1,'COMPANION'),outside=await login(3);
 const q=member.tab;
 const take=(tab,name)=>tab.screenshot({path:dir+'/'+name+'.png',animations:'disabled',
  mask:[tab.locator('.tm-chat-content p,.tm-chat-composer textarea,.tm-inbox-name small,.tm-chat-list [data-kind] small')]});
 const write=(tab,path)=>tab.waitForResponse(r=>r.url().endsWith(path)&&r.request().method()==='POST');
 const notices=async actor=>(await call(actor,'/v1/notifications?mode=all')).items;
 const denied=(actor,path)=>call(actor,path,undefined,'GET',404);
 try{
  p.setDefaultTimeout(10500);q.setDefaultTimeout(10500);
  const {id:group}=await call(owner,'/v1/inbox',{tripId:plan.id});
  const chat='/inbox/'+group,room='/v1'+chat,board='/community?groupId='+group;
  const access=async enabled=>call(owner,room+'/members/demo-companion',{enabled,grantVersion:(await call(owner,room)).grantVersion},'PUT');
  await access(true);
  const body='@demo-companion Mình nên bắt đầu ngắm phố đèn lồng từ đâu?';
  const {id}=await call(owner,'/v1/community',{operationId:key(),kind:'status',visibility:'private',groupId:group,body,placeIds:[],mediaIds:[],guideId:null});
  const link='/posts/'+id,path='/v1'+link,comments=path+'/comments',ballot=plan.trip+'/suggestions';
  for(const uri of [path,comments,room,ballot])await denied(outside,uri);
  assert.equal((await call(member,path)).groupId,group);
  await q.bringToFront();await q.setViewportSize({width:390,height:844});await q.goto(link);
  const detail=q.locator('.tm-dialog-post-detail[open]');
  await q.locator('.tm-comment-field textarea').fill(note);
  await q.locator('.tm-discussion-picker summary').click();
  await q.locator('.tm-discussion-picker input[type=search]').fill('Hội An');
  await q.locator('[data-meeting-venue]').filter({hasText:'Phố cổ Hội An'}).first().click();
  await q.locator('.tm-comment-chips .tm-chip').first().waitFor();
  const posted=write(q,comments);await q.getByRole('button',{name:'Gửi bình luận',exact:true}).last().click();
  assert.equal((await posted).status(),200);
  await detail.getByText(note,{exact:true}).first().waitFor();await shot(q,'comment');
  const rows=(await call(member,comments)).items;
  assert.equal(rows.length,1);assert.deepEqual(rows[0].placeIds,['hoi-an']);
  const source={postId:id,commentId:rows[0].id};
  await p.bringToFront();await p.goto(board);
  await p.locator('[data-feed-id="'+id+'"] .tm-forward').first().click();
  const send=p.locator('.tm-forward-sheet[open] .tm-send-to');
  await send.first().waitFor();assert.equal(await send.count(),1);
  const sent=write(p,room+'/messages');await send.first().click();
  assert.equal((await sent).status(),200);await p.waitForURL('**'+chat);
  const history=(await call(member,room+'/messages')).items;
  assert.equal(history.length,1);assert.equal(history[0].attachment.href,link);
  assert.equal(history[0].attachment.previewId,undefined);
  const seen=(await notices(member)).filter(n=>[chat,link,'/trips/'+plan.id+'/planner'].includes(n.href));
  assert.deepEqual(seen.map(n=>n.type).sort(),['invite','mention','message']);
  const reply=(await notices(owner)).find(n=>n.type==='comment'&&n.href===link);assert.ok(reply);
  await q.bringToFront();await q.goto(chat);
  const attachment=q.locator('.tm-chat-attachment[data-kind=post][href="'+link+'"]');
  await attachment.waitFor();await take(q,'forwarded');await attachment.click();
  await detail.getByText(note,{exact:true}).first().waitFor();
  await detail.getByRole('button',{name:/Thêm vào lịch · Phố cổ Hội An/}).first().click();
  const form=q.locator('.tm-add-to-trip[open]');
  await form.locator('select').first().selectOption(plan.id);
  const submit=form.getByRole('button',{name:'Gửi đề xuất',exact:true});
  await submit.waitFor();await take(q,'proposal');
  const proposal=write(q,plan.trip+'/apply');await submit.click();
  const saved=await proposal;assert.equal(saved.status(),200);
  const intent=saved.request().postDataJSON();
  assert.equal(intent.action,'suggest');assert.equal(intent.placeId,'hoi-an');assert.deepEqual(intent.placeOrigin,source);
  assert.ok(!JSON.stringify(intent).includes(note));
  const ideas=(await call(owner,ballot)).items;
  assert.equal(ideas.length,1);assert.equal(ideas[0].placeId,'hoi-an');assert.equal(ideas[0].status,'pending');
  assert.ok(!JSON.stringify(ideas).includes(note));
  const discussion=ballot+'/'+ideas[0].id+'/discussion';
  const context=async actor=>(await call(actor,discussion)).items;
  const provenance=await context(member);
  assert.equal(provenance[0].source,'comment');assert.ok(!JSON.stringify(provenance).includes(note));
  await record({id:'8.3-B',groupPost:true,outsiderDenied:4,commentPin:rows[0].placeIds[0],openedFromChat:true,originalSource:true,proposals:1,notices:seen.length+1});

  // Group access and trip membership have separate lifetimes. Losing the
  // former must invalidate the original post, even for a current companion.
  await access(false);
  for(const uri of [path,comments,'/v1'+board,room,room+'/messages'])await denied(member,uri);
  assert.equal((await call(member,ballot)).items.length,1);
  assert.equal((await context(member))[0].source,undefined);
  assert.equal((await context(owner))[0].source,'comment');
  await plan.apply({action:'suggest',placeOrigin:source,placeId:'hoi-an'},404,member);
  const hidden=(items,n)=>{
   const entry=items.find(item=>item.id===n.id);
   if(n.type==='message'){assert.equal(entry,undefined);return;}
   assert.ok(entry);assert.equal(entry.href,null);assert.equal(entry.label,'Nội dung này hiện không khả dụng.');
   assert.equal(entry.schedule,undefined);
  };
  const revoked=await notices(member);
  for(const n of seen.filter(n=>n.type!=='invite'))hidden(revoked,n);
  hidden(await notices(owner),reply);
  assert.ok(revoked.find(n=>n.id===seen.find(x=>x.type==='invite').id).href);
  await call(owner,plan.trip+'/members/beta2-demo-companion',{role:null,grantVersion:(await plan.read(member)).grantVersion},'PUT');
  for(const uri of [plan.trip,ballot,discussion])await denied(member,uri);
  const after=await notices(member);
  for(const n of seen)hidden(after,n);
  assert.ok(!JSON.stringify(after).includes(title));
  await q.goto(link);await q.locator('.tm-dialog-post-detail .tm-message').first().waitFor();
  assert.equal(await q.locator('.tm-post-content').count(),0);assert.ok(!(await q.locator('body').innerText()).includes(note));
  await take(q,'old-link');
  await q.goto('/notifications?mode=all');await q.getByText('Nội dung này hiện không khả dụng.',{exact:true}).first().waitFor();
  for(const target of [link,chat,'/trips/'+plan.id+'/planner'])assert.equal(await q.locator('a[href="'+target+'"]').count(),0);
  await take(q,'old-notices');
  assert.equal((await call(owner,ballot)).items.length,1);
  await record({id:'8.3-B',removedGroup:true,oldGroupLinksDenied:5,staleProposal:404,removedTrip:true,oldTripLinksDenied:3,sourceHidden:true,noticesRedacted:3,noticesRemoved:1,originalProposalPreserved:true});
 }catch(error){await take(q,'member-failure');await take(p,'owner-failure');throw error}
 finally{await member.tab.context().close();await outside.tab.context().close()}
}
