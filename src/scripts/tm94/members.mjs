import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call} from '../m6-pilot.mjs';
import {newPlan,ownerOf,key} from './trip-fixture.mjs';

export async function run({p,login,record,shot}){
 assert.ok(usesFirebaseEmulators());const {db}=getFirebaseAdmin();
 const owner=await ownerOf(p),friend=await login(1),other=await login(3);
 const {id,trip,read}=await newPlan(owner),path='/trips/'+id+'/members';
 const uid='beta2-demo-companion',memberUrl=trip+'/members/'+uid,invites=trip+'/invites';
 const roster=async actor=>(await call(actor,trip+'/members')).items;
 const grant=async()=> (await roster(owner)).find(row=>row.uid===uid);
 const btn=name=>p.getByRole('button',{name,exact:true}).first();
 const create=(role='COMPANION',actor=owner,handle='demo-companion',status=200)=>call(actor,invites,{operationId:key(),handle,role},'POST',status);
 const accept=(actor,invite,status=200)=>call(actor,'/v1/invites/'+invite+'/accept',{},'POST',status);
 const input=p.locator('.tm-invite-recipient input');
 const inviteBy=async(value,name)=>{
  await p.goto(path);await btn('Mời bạn đồng hành').click();
  if(name==='link'){
   await input.fill('https://example.invalid/u/demo-companion');await p.locator('#invite-lookup [role=alert]').waitFor();
   assert.ok(await btn('Gửi lời mời').isDisabled());
  }
  await input.fill(value);await p.locator('#invite-person').waitFor();await shot(p,name);
  const pending=p.waitForResponse(r=>r.url().endsWith(invites)&&r.request().method()==='POST');
  await btn('Gửi lời mời').click();const response=await pending;assert.equal(response.status(),200);
  const result=await response.json();assert.deepEqual(await call(owner,invites,response.request().postDataJSON()),result);
  return result.id;
 };
 try{
  p.setDefaultTimeout(8700);await p.bringToFront();await p.setViewportSize({width:390,height:844});
  assert.deepEqual((await roster(owner)).map(row=>row.role),['OWNER']);
  const issued=Date.now(),initial=await inviteBy('@demo-companion','name');
  await accept(other,initial,404);await create('EDITOR',owner,undefined,409);
  assert.equal((await call(owner,trip+'/pending-invites')).items.length,1);
  const invitation=db.doc('beta2Invites/'+initial),expiry=(await invitation.get()).get('expiresAt');
  assert.ok(expiry>=issued+48*3600000 && expiry<=Date.now()+48*3600000);
  await invitation.update({expiresAt:Date.now()-100});await accept(friend,initial,410);
  assert.equal((await call(owner,trip+'/pending-invites')).items.length,0);
  const declined=(await create()).id;
  await call(friend,'/v1/invites/'+declined+'/decline',{});await accept(friend,declined,404);
  const cancelled=(await create('VIEWER')).id;
  await call(owner,'/v1/invites/'+cancelled+'/cancel',{});await accept(friend,cancelled,404);
  const next=await inviteBy('https://heytripmate.me/u/demo-companion','link');
  const twins=await Promise.all([accept(friend,next),accept(friend,next)]);
  assert.deepEqual(twins.map(x=>x.id),[id,id]);
  const accepted=await db.collection('beta2Trips/'+id+'/audit').where('action','==','accepted').get();
  assert.equal(accepted.size,1);assert.equal((await roster(owner)).length,2);
  await create('EDITOR',owner,undefined,409);await create('VIEWER',friend,'demo-ux4',403);
  const first=await grant();assert.equal(first.role,'COMPANION');
  await call(owner,trip+'/leave',{operationId:key(),grantVersion:first.grantVersion},'POST',403);
  await call(owner,trip+'/members/beta2-demo-owner',{role:null,grantVersion:first.grantVersion},'PUT',403);
  await p.setViewportSize({width:1440,height:900});await p.goto(path);await btn('Quản lý Minh Trần').click();
  const update=p.waitForResponse(r=>r.url().endsWith(memberUrl)&&r.request().method()==='PUT');
  await p.locator('.tm-member-actions select').selectOption('EDITOR');assert.equal((await update).status(),200);
  assert.equal((await read(friend)).role,'EDITOR');
  await call(owner,memberUrl,{role:null,grantVersion:first.grantVersion},'PUT',409);
  await p.goto(path);await btn('Quản lý Minh Trần').click();await shot(p,'editor');
  const pending=(await create('COMPANION',owner,'demo-ux4')).id;
  await btn('Chuyển quyền chủ chuyến').click();await shot(p,'transfer');
  await btn('Xác nhận chuyển quyền').click();await p.locator('.tm-trip-workspace[data-role=EDITOR]').waitFor();
  assert.equal((await read(friend)).role,'OWNER');assert.equal((await read(owner)).role,'EDITOR');
  await accept(other,pending,404);
  const final=await roster(friend);assert.equal(final.filter(row=>row.role==='OWNER').length,1);
  assert.equal(final.length,2);assert.equal(new Set(final.map(row=>row.uid)).size,2);
  const previous=final.find(row=>row.role==='EDITOR');assert.ok(previous?.grantVersion);
  await call(friend,trip+'/members/'+previous.uid,{role:null,grantVersion:previous.grantVersion},'PUT');
  await call(owner,trip,undefined,'GET',404);assert.deepEqual((await roster(friend)).map(row=>row.role),['OWNER']);
  await record({id:'TM-068',routes:['handle','profile'],untrustedBlocked:true,expiryHours:48,expired:410,declined:404,cancelled:404,replay:true,duplicate:409,accepts:2,newGrants:accepted.size,wrongActor:404,roleChanged:true,oldGrant:409,ownerLeave:403,ownerRemoval:403,transferred:true,pendingAfterTransfer:404,owners:1,membersAfterTransfer:2,revokedFormerOwner:404,membersAfterRevoke:1});
 }catch(e){await shot(p,'failure');throw e}finally{for(const {tab} of [friend,other])await tab.context().close()}
}
