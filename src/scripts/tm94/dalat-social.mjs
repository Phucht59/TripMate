import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call,makePhotoPost} from '../m6-pilot.mjs';
import {joinPlan,key,newPlan,ownerOf} from './trip-fixture.mjs';

function localOnly(p,baseURL){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
}
const button=(node,name)=>node.getByRole('button',{name,exact:true});
const write=(tab,path)=>tab.waitForResponse(r=>new URL(r.url()).pathname===path && r.request().method()==='POST');
const fit=async tab=>assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

// Start with no session, then use an emulator member. Never send a write to production.
export async function checkPlanFromPost({p,browser,baseURL,record,shot,login,f},width){
  localOnly(p,baseURL);
  const phone=width<768;
  const writer=await login(6);
  const context=await browser.newContext({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',
    viewport:{width,height:phone?844:900},isMobile:phone,hasTouch:phone,colorScheme:phone?'light':'dark',serviceWorkers:'block'});
  let post;
  try{
    post=await makePhotoPost(writer,{body:'Hẹn ở Hạ Long · '+key().slice(0,5),visibility:'public',placeIds:['ha-long'],
      files:[['ha-long','Vịnh · lumoplank · CC0']]});
    await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    const tab=await context.newPage();
    tab.setDefaultTimeout(12000);
    const create=[];
    tab.on('request',req=>{if(req.method()==='POST' && new URL(req.url()).pathname==='/v1/trips')create.push(req.postDataJSON())});
    const card=tab.locator('.tm-feed .tm-post[data-feed-id="'+post.id+'"]');
    const plan=card.locator('.tm-post-plan');
    let actions=0;
    const tap=el=>{actions++;return phone?el.tap():el.click()};
    await tab.goto('/community');
    await tap(plan);
    await tab.locator('.tm-preview-route a[href="/places/ha-long"]').waitFor();
    await fit(tab);
    await shot(tab,'post-guest-'+width);
    await tap(tab.getByRole('link',{name:'Đăng nhập để tiếp tục'}));
    await tab.locator('.tm-auth-context').waitFor();
    await tab.locator('[name=email]').fill(f.accounts[6]);
    await tab.locator('[name=password]').fill(f.password);
    await tap(button(tab,'Đăng nhập'));
    const confirm=tab.locator('.tm-create-submit:enabled');
    await confirm.waitFor();
    assert.equal(create.length,0);
    await tab.goto('/community');
    actions=0;
    await tap(plan);
    await confirm.waitFor();
    assert.equal(create.length,0);
    await fit(tab);
    await shot(tab,'post-plan-'+width);
    await tap(confirm);
    await tab.waitForURL(/\/trips\/[^/]+\/planner/);
    await tab.locator('.tm-plan-line .tm-plan-row').filter({hasText:'Vịnh Hạ Long'}).first().waitFor();
    assert.equal(create.length,1);
    assert.deepEqual(create[0].postPlaces,{postId:post.id,placeIds:['ha-long']});
    assert.equal(create[0].savedSchedule[0].day,1);
    await fit(tab);
    await shot(tab,'post-created-'+width);
    assert.equal(actions,2);
    await record({id:'post-plan',width,guestPreview:true,authReturn:true,memberActions:actions,creates:create.length,day:1});
    const group=await newPlan(writer,{title:'Cùng đi vịnh '+key().slice(0,5),destination:'Hạ Long'});
    await group.add({title:'Gặp ở bến',time:'08:00',visit:{minutes:60}});
    const before=await group.read();
    await tab.goto('/community');await tap(plan);
    await tab.locator('.tm-route-target select').selectOption(group.id);
    const merge=tab.locator('.tm-route-merge');
    assert.equal(await merge.locator('.tm-route-move select').inputValue(),'1');
    await tap(merge.locator('.tm-saved-clock button'));
    await merge.locator('.tm-window-conflict').filter({hasText:'Gặp ở bến'}).waitFor();
    const submit=button(merge,'Thêm vào chuyến đi');
    assert(await submit.isDisabled());
    await fit(tab);await shot(tab,'post-conflict-'+width);
    await merge.locator('input[type=time]').fill('09:30');
    assert(await submit.isEnabled());
    assert.deepEqual((await group.read()).activities,before.activities);
    await tap(submit);
    await tab.waitForURL(url=>url.pathname==='/trips/'+group.id+'/planner');
    const after=await group.read();
    assert.equal(after.trip.revision,before.trip.revision+1);
    assert.equal(after.activities.filter(s=>s.placeId==='ha-long' && s.time==='09:30').length,1);
    await record({id:'post-merge',width,conflictBlocked:true,unchangedUntilConfirm:true,confirmed:'09:30'});
    const title='Chuyến đang đi '+key().slice(0,4);
    const current=await newPlan(writer,{title,destination:'Hạ Long',
      startDate:group.date(-1),endDate:group.date(1)});
    await tab.goto('/community');actions=0;
    await tap(plan);
    const direct=tab.locator('.tm-direct-trip').filter({hasText:title});
    await direct.waitFor();
    assert.match(await direct.innerText(),/Chuyến đang đi/);
    const targetSize=async control=>{
      const {width:w,height:h}=await control.boundingBox();
      assert(w>=43.5 && h>=43.5,'Route action has a small target');
      return [Math.round(w),Math.round(h)];
    };
    const choiceSize=await targetSize(direct);
    await fit(tab);await shot(tab,'post-pick-'+width);
    await tap(direct);
    await merge.locator('.tm-merge-day').waitFor();
    assert.equal(await merge.locator('.tm-route-move select').inputValue(),'2');
    assert.equal((await current.read()).activities.length,0);
    assert(await submit.isEnabled());
    await fit(tab);
    const confirmSize=await targetSize(submit);
    await shot(tab,'post-today-'+width);
    await tap(submit);
    await tab.waitForURL(url=>url.pathname==='/trips/'+current.id+'/planner');
    const placed=(await current.read()).activities;
    assert.equal(placed.length,1);
    assert.equal(placed[0].placeId,'ha-long');
    assert.equal(placed[0].date,current.date(0));
    assert.equal(actions,3);
    await record({id:'post-existing',width,choiceSize,confirmSize,memberActions:actions,input:phone?'tap':'click',day:2,place:placed[0].placeId});

    // A signed-in reader with an outstanding email check must keep the
    // source post through verification. Only the local Auth emulator changes.
    assert(usesFirebaseEmulators());
    const {auth,app}=getFirebaseAdmin();
    assert.equal(app.options.projectId,'demo-tripmate-foundation');
    for(const reload of [false,true]){
      const uid='post-pending-'+key(),email=uid+'@tripmate.example.test',password=crypto.randomUUID();
      const pending=await browser.newContext({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',hasTouch:phone,
        viewport:{width,height:phone?844:900},isMobile:phone,serviceWorkers:'block'});
      try{
        await pending.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
        await auth.createUser({uid,email,password,emailVerified:false});
        const reader=await pending.newPage();
        reader.setDefaultTimeout(12000);
        await reader.goto('/auth');
        await reader.locator('input[name=email]').fill(email);
        await reader.locator('input[name=password]').fill(password);
        await button(reader,'Đăng nhập').click();
        await reader.waitForURL('**/auth/otp');
        await reader.goto('/community');
        await reader.locator('.tm-feed .tm-post[data-feed-id="'+post.id+'"] .tm-post-plan').click();
        await reader.getByRole('link',{name:'Xác minh email để tiếp tục'}).click();
        await reader.waitForURL('**/auth/otp');
        await auth.updateUser(uid,{emailVerified:true});
        const statuses=[];
        reader.on('response',r=>{if(new URL(r.url()).pathname==='/v1/account')statuses.push(r.status())});
        if(reload)await reader.reload();
        else{
          const reply=reader.waitForResponse(r=>new URL(r.url()).pathname==='/v1/auth/otp/request-verification');
          await button(reader,'Gửi mã xác minh').click();
          assert.equal((await (await reply).json()).emailVerified,true);
        }
        try{
          await reader.waitForURL('**/trips/new?from=post');
          await reader.locator('.tm-route-line').filter({hasText:'Vịnh Hạ Long'}).waitFor();
        }catch(e){console.error('Account statuses',statuses);await shot(reader,'otp-return-failed-'+width);throw e}
        await record({id:'post-verified-return',width,reload,statuses,sourceRestored:true,emulator:true});
      }finally{await pending.close();await auth.deleteUser(uid)}
    }

  }finally{
    await context.close();
    if(post)await call(writer,'/v1/posts/'+post.id,undefined,'DELETE');
    await writer.tab.context().close();
  }
}

// Deliberately use the second photo. A carousel reset to the cover is
// invisible to tests that only flip the first image of a post.
export async function checkFlip({p,baseURL,record,shot,login},width){
  localOnly(p,baseURL);
  assert.equal(new URL(process.env.TRIPMATE_MEDIA_SUPABASE_URL).hostname,'127.0.0.1');
  const reader=await ownerOf(p),writer=await login(6);
  const author=(await call(writer,'/v1/account')).profile.handle;
  const profile='/v1/profiles/'+author;
  const {following}=await call(reader,profile);
  const follow=enabled=>call(reader,profile+'/follow',{enabled},'PUT');
  const mobile=width<768;
  const session=mobile?await p.context().newCDPSession(p):null;
  const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:0}]});
  const activate=async loc=>{
    await loc.waitFor();
    if(!mobile)return loc.press('Enter');
    await loc.click({trial:true});
    const b=await loc.boundingBox();
    assert(b && b.height>=40 && b.width>=40);
    await touch('touchStart',b.x+b.width/2,b.y+b.height/2);
    await touch('touchEnd');
  };
  let post;
  try{
    if(!following)await follow(true);
    post=await makePhotoPost(writer,{body:'Hai góc nhìn từ vịnh Hạ Long · '+key().slice(0,5),visibility:'followers',
      placeIds:['ha-long'],files:[['ha-long','Vịnh · lumoplank · CC0'],['m6-rock','Đảo · Radek Kucharski · CC BY 2.0']]});
    const card=p.locator('.tm-feed .tm-post[data-feed-id="'+post.id+'"]');
    const strip=card.locator('.tm-photo-story');
    const second=strip.locator('[data-slide-id="'+post.mediaIds[1]+'"]');
    const turn=button(card,'Lật ảnh xem địa điểm · Vịnh Hạ Long');
    const back=button(card,'Trở lại ảnh · Vịnh Hạ Long');
    const forward=card.locator('.tm-feed-locale[href="/places/ha-long"]');
    const reversed=card.locator('.tm-photo-reverse');
    const image=async()=>{
      await card.locator('.tm-album-progress i:nth-child(2)[data-active=true]').waitFor({state:'attached'});
      await second.locator('img').first().waitFor();
      await second.evaluate(async node=>{
        await node.querySelector('img').decode();
        const left=node.getBoundingClientRect().left-node.parentElement.getBoundingClientRect().left;
        if(Math.abs(left)>2)throw Error('Second slide is no longer aligned with the photo strip');
      });
      assert.equal(await strip.evaluate(node=>node.inert),false);
      await turn.waitFor();
      assert.equal(await turn.getAttribute('aria-expanded'),'false');
    };
    const place=async link=>{
      assert.equal(await link.getAttribute('href'),'/places/ha-long');
      await activate(link);
      await p.waitForURL(url=>url.pathname==='/places/ha-long');
      await p.getByRole('heading',{level:1,name:'Vịnh Hạ Long',exact:true}).waitFor();
      await activate(button(p.locator('.tm-place-page .tm-guide-nav'),'Quay lại bài viết'));
      await p.waitForURL(url=>url.pathname==='/community' && url.searchParams.get('feed')==='following');
      await card.waitFor();
      await card.locator('.tm-turn-photo').waitFor();
      if(await back.isVisible())await activate(back);
      await image();
    };
    await p.bringToFront();
    await p.goto('/community?feed=following');
    await turn.waitFor();
    await strip.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    if(mobile){
      await session.send('Emulation.setTouchEmulationEnabled',{enabled:true});
      const b=await strip.boundingBox();
      const drag=(type,d)=>touch(type,b.x+b.width*d,b.y+b.height*.45);
      await drag('touchStart',.84);
      for(let i=1;i<=7;i++)await drag('touchMove',.84-i*.10);
      await touch('touchEnd');
    }else await strip.locator('a').first().press('ArrowRight');
    await p.waitForFunction(id=>{
      const el=document.querySelector('[data-slide-id="'+id+'"]');
      return el && Math.abs(el.getBoundingClientRect().left-el.parentElement.getBoundingClientRect().left)<2;
    },post.mediaIds[1]);
    await image();
    await fit(p);
    await shot(p,'dalat-flip-original-'+width);
    await activate(turn);
    await reversed.waitFor();
    assert.equal(await strip.evaluate(node=>node.inert),true);
    assert.equal(await back.getAttribute('aria-expanded'),'true');
    await fit(p);
    await shot(p,'dalat-flip-reverse-'+width);
    if(mobile)await activate(back);
    else{
      await p.keyboard.press('Escape');
      await turn.waitFor();
      assert(await turn.evaluate(el=>el===document.activeElement));
    }
    await image();
    await activate(turn);
    await place(reversed.locator('.tm-reverse-copy a'));
    await place(forward);
    await shot(p,'dalat-flip-return-'+width);
    await record({id:'A05',width,input:mobile?'touch':'keyboard',slide:2,place:'ha-long',
      flipBack:true,placeBack:true,directLink:true,accessibleLabels:true});
  }finally{
    if(session){
      await session.send('Emulation.setTouchEmulationEnabled',{enabled:false});
      await session.detach();
    }
    if(post)await call(writer,'/v1/posts/'+post.id,undefined,'DELETE');
    if(!following)await follow(false);
    await writer.tab.context().close();
  }
}

// Each run owns its group, place-tagged comment and message. Other current
// chats and previously generated notifications are irrelevant to this test.
export async function checkComments({p,baseURL,record,shot,login},width){
  localOnly(p,baseURL);
  const owner=await ownerOf(p);
  const title='Hội An cuối tuần '+key().slice(0,6);
  const plan=await newPlan(owner,{title,destination:'Hội An'});
  const member=await joinPlan(owner,login,plan.trip,1,'COMPANION');
  const q=member.tab;
  const note='Đợi ở đầu phố trước giờ thắp đèn · '+key().slice(0,6);
  const body='Hẹn nhóm ở đâu để ngắm đèn lồng · '+key().slice(0,6);
  const denied=path=>call(member,path,undefined,'GET',404);
  let post;
  try{
    await q.setViewportSize({width,height:width<768?844:900});
    const {id:group}=await call(owner,'/v1/inbox',{tripId:plan.id});
    const chat='/inbox/'+group,room='/v1'+chat,board='/community?groupId='+group;
    const grant=async enabled=>call(owner,room+'/members/demo-companion',
      {enabled,grantVersion:(await call(owner,room)).grantVersion},'PUT');
    await grant(true);
    post=await call(owner,'/v1/community',{operationId:key(),kind:'status',visibility:'private',groupId:group,
      body,placeIds:[],mediaIds:[],guideId:null});
    const link='/posts/'+post.id,path='/v1'+link,comments=path+'/comments';
    assert.equal((await call(member,path)).groupId,group);
    const detail=q.locator('.tm-dialog-post-detail[open]');
    await q.bringToFront();
    await q.goto(link);
    await detail.locator('.tm-comment-field textarea').fill(note);
    await detail.locator('.tm-discussion-picker summary').click();
    await detail.locator('.tm-discussion-picker input[type=search]').fill('Hội An');
    await detail.locator('[data-meeting-venue]').filter({hasText:'Phố cổ Hội An'}).first().click();
    await detail.locator('.tm-comment-chips .tm-chip').first().waitFor();
    const written=write(q,comments);
    await button(detail,'Gửi bình luận').last().click();
    assert.equal((await written).status(),200);
    await detail.getByText(note,{exact:true}).first().waitFor();
    const rows=(await call(owner,comments)).items;
    assert.equal(rows.length,1);
    assert.deepEqual(rows[0].placeIds,['hoi-an']);
    assert.equal(rows[0].author.handle,'demo-companion');
    await fit(q);
    await shot(q,'dalat-group-comment-'+width);
    await p.bringToFront();
    await p.goto(board);
    await p.locator('[data-feed-id="'+post.id+'"] .tm-forward').first().click();
    const recipient=p.locator('.tm-forward-sheet[open] .tm-send-to').filter({hasText:title});
    await recipient.waitFor();
    const sent=write(p,room+'/messages');
    await recipient.click();
    const response=await sent;
    assert.equal(response.status(),200);
    const request=response.request().postDataJSON();
    assert.deepEqual(request.attachment,{type:'post',id:post.id});
    assert.equal(request.text,'');
    await p.waitForURL('**'+chat);
    const history=(await call(member,room+'/messages')).items;
    assert.equal(history.filter(m=>m.attachment?.href===link).length,1);
    assert(!JSON.stringify(history).includes(note));
    await q.bringToFront();
    await q.goto(chat);
    await q.locator('.tm-chat-attachment[data-kind=post][href="'+link+'"]').click();
    await detail.getByText(note,{exact:true}).first().waitFor();
    await detail.getByRole('button',{name:/Thêm vào lịch · Phố cổ Hội An/}).first().waitFor();
    await grant(false);
    for(const uri of [path,comments,'/v1'+board,room,room+'/messages'])await denied(uri);
    await q.goto(link);
    await detail.locator('.tm-message').first().waitFor();
    assert.equal(await detail.locator('.tm-post-content,.tm-comment-field textarea').count(),0);
    assert(!(await q.locator('body').innerText()).includes(note));
    assert(!(await q.locator('body').innerText()).includes(body));
    await shot(q,'dalat-group-revoked-'+width);
    assert.deepEqual((await call(owner,comments)).items[0].placeIds,['hoi-an']);
    assert.equal((await plan.read(member)).trip.title,title);
    await record({id:'A06',width,commentPlace:'hoi-an',recipient:'trip group',commentCount:1,delivered:1,
      oldLinkDenied:true,deniedReads:5,tripMembershipRetained:true,ownerStillReadable:true});
  }finally{
    if(post)await call(owner,'/v1/posts/'+post.id,undefined,'DELETE');
    await call(owner,plan.trip,{operationId:key(),baseRevision:(await plan.read()).trip.revision},'DELETE');
    await q.context().close();
    await p.bringToFront();
  }
}