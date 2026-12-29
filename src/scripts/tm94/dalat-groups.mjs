import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call} from '../m6-pilot.mjs';
import {key,newPlan,ownerOf} from './trip-fixture.mjs';

// A01 + A04. The new member never shares storage, auth state or a page with
// the suite's owner. The same member tests independent chat and trip grants.
export async function checkGroups({p,baseURL,record,shot},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  assert.ok(usesFirebaseEmulators());
  const {app,db,auth}=getFirebaseAdmin();
  assert.equal(app.options.projectId,'demo-tripmate-foundation');
  const owner=await ownerOf(p);
  const uid='demo-dalat-'+key(),email=uid+'@tripmate.example.test',password=crypto.randomUUID();
  const errors=[];
  const browser=p.context().browser();
  const start=async()=>{
    const c=await browser.newContext({baseURL,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',
      serviceWorkers:'block',ignoreHTTPSErrors:true,hasTouch:width<600,viewport:{width,height:width<600?844:900}});
    const tab=await c.newPage();
    tab.setDefaultTimeout(12000);
    tab.on('pageerror',e=>errors.push(e.name));
    return tab;
  };
  const signIn=async tab=>{
    await tab.locator('input[name=email]').fill(email);
    await tab.locator('input[name=password]').fill(password);
    await tab.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  };
  await auth.createUser({uid,email,password,emailVerified:true});
  let q;
  try{
    assert.equal((await db.doc('beta2Accounts/'+uid).get()).exists,false);
    q=await start();
    await q.goto('/auth');
    const [setup]=await Promise.all([
      q.waitForResponse(r=>r.url()===baseURL+'/v1/account/onboarding' && r.request().method()==='POST'),
      signIn(q),
    ]);
    assert.equal(setup.status(),200);
    assert.deepEqual(setup.request().postDataJSON(),{automatic:true});
    const {handle,tastes}=await setup.json();
    assert.deepEqual(tastes,[]);
    await q.waitForURL('**/community');
    const intro=q.locator('.tm-first-visit');
    await intro.waitFor();
    assert.equal(await intro.getByText('Tìm cảm hứng').getAttribute('href'),'/explore');
    assert.equal(await intro.getByText('Tạo chuyến đi').getAttribute('href'),'/trips/new');
    await shot(q,'dalat-fresh-'+width);
    await intro.getByRole('button',{name:'Bỏ qua'}).click();
    await intro.waitFor({state:'detached'});
    await q.locator('.tm-composer-trigger').waitFor();
    await q.goto('/trips/new');
    await q.locator('input[name=destination]').waitFor();
    const title='Đồi thông '+key().slice(0,6);
    const plan=await newPlan(owner,{title});
    const invite=await call(owner,plan.trip+'/invites',{operationId:key(),role:'COMPANION',handle});
    // Opening an invitation from a new tab with no session must return to
    // the exact invitation, not restart onboarding or silently join a chat.
    await q.context().close();
    q=await start();
    const invitePath='/invites/'+invite.id;
    await q.goto(invitePath);
    await q.waitForURL('**/auth');
    const [ticket]=await Promise.all([
      q.waitForResponse(r=>r.url()===baseURL+'/v1/invites/'+invite.id && r.request().method()==='GET'),
      signIn(q),
    ]);
    assert.equal(ticket.status(),200);
    const member={tab:q,headers:{authorization:ticket.request().headers().authorization}};
    assert.equal(new URL(q.url()).pathname,invitePath);
    await q.locator('.tm-ticket').getByText(title,{exact:true}).first().waitFor();
    await q.locator('.tm-invite-decision').getByRole('button',{name:'Chấp nhận'}).click();
    const planner='/trips/'+plan.id+'/planner';
    const onPlan=async()=>{
      await q.locator('.tm-itinerary-page').waitFor();
      assert.equal(new URL(q.url()).pathname,planner);
    };
    await onPlan();
    assert.equal((await plan.read(member)).role,'COMPANION');
    assert.deepEqual((await call(member,'/v1/inbox?box=main')).items,[]);
    await record({id:'A01',width,fresh:true,skipped:true,profileFieldsRequired:0,createForm:true,
      invitationAfterLogin:true,correctPlanner:true,automaticChatMembership:false});

    const group=async tripId=>{
      const {id}=await call(owner,'/v1/inbox',{tripId});
      const thread='/v1/inbox/'+id;
      const change=async enabled=>call(owner,thread+'/members/'+handle,
        {enabled,grantVersion:(await call(owner,thread)).grantVersion},'PUT');
      await change(true);
      return {thread,change,path:'/community?groupId='+id};
    };
    const allowed=await group(plan.id);
    const secretTitle='Chuyến riêng '+key().slice(0,6);
    const restricted=await newPlan(owner,{title:secretTitle});
    const chatOnly=await group(restricted.id);
    const index=q.locator('.tm-group-boards');
    const section=q.locator('.tm-community-board');
    const tripLink=section.locator('.tm-board-trip');
    const openBoard=async room=>{
      await q.goto('/community?feed=groups');
      const link=index.locator('a[href="'+room.path+'"]');
      await link.waitFor();
      assert.equal(await index.locator('a[href="/trips"]').innerText(),'Xem danh sách chuyến đi');
      assert.ok(!(await index.innerText()).includes(secretTitle));
      await link.click();
      await tripLink.waitFor();
      assert.equal(new URL(q.url()).search,new URL(room.path,baseURL).search);
    };
    const listOnly=async(room,trip)=>{
      const projection=await call(member,room.thread);
      assert.equal(projection.tripId,undefined);
      assert.equal(projection.title,'Nhóm chuyến đi');
      await call(member,trip.trip,undefined,'GET',404);
      await tripLink.waitFor();
      assert.equal(await tripLink.getAttribute('href'),'/trips');
      assert.equal(await tripLink.innerText(),'Xem danh sách chuyến đi');
      assert.equal(await section.locator('h1').innerText(),'Nhóm chuyến đi');
      assert.equal(await section.locator('a[href*="'+trip.id+'"]').count(),0);
    };
    await openBoard(chatOnly);
    await listOnly(chatOnly,restricted);
    await shot(q,'dalat-group-list-'+width);
    await tripLink.click();
    await q.waitForURL('**/trips');
    await openBoard(allowed);
    assert.equal(await tripLink.getAttribute('href'),planner);
    assert.equal(await section.locator('h1').innerText(),'Nhóm '+title);
    await shot(q,'dalat-group-trip-'+width);
    await tripLink.click();
    await onPlan();
    await call(owner,plan.trip+'/members/'+uid,{role:null,grantVersion:(await plan.read(member)).grantVersion},'PUT');
    await q.goto(allowed.path);
    await listOnly(allowed,plan);
    await allowed.change(false);
    await q.goto(allowed.path);
    await index.getByRole('alert').getByText('Nhóm này không còn khả dụng.').waitFor();
    assert.ok(!(await index.innerText()).includes(title));
    assert.equal(await tripLink.count(),0);
    await call(member,allowed.thread,undefined,'GET',404);
    await call(member,'/v1'+allowed.path,undefined,'GET',404);
    await shot(q,'dalat-group-denied-'+width);
    await chatOnly.change(false);
    assert.deepEqual(errors,[]);
    await record({id:'A04',width,groups:2,authorizedPlanner:true,chatOnlyList:true,
      tripRevokedOnReopen:true,groupRevokedOnReopen:true,restrictedLinks:0});
  }finally{
    await q?.context().close();
    await auth.deleteUser(uid);
    await p.bringToFront();
  }
}
