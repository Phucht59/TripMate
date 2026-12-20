import {execFileSync} from 'node:child_process';
import {changeVisibility} from './page-transition.mjs';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
const access=process.argv.includes('--member-access');
const visit=process.argv.includes('--invite-visit');
const server = await createServer({ plugins:(access||visit)&&variant==='before'?[{
 name:'invite-visit-before',enforce:'pre',load(id){
  if(id.endsWith('/features/Connections.tsx'))return execFileSync('git',['show',(access?'decad18':'43fb0ca')+':src/apps/web/src/features/Connections.tsx'],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{ host:'127.0.0.1',port:4191,strictPort:true,hmr:false } });
const widths=[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560];
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(access||visit||process.argv.includes('--local')?'.local/launch/v4-invite-visit/':'../docs/refinement/members/')+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4191',colorScheme:theme,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});

 const people=['Linh','Vũ Ngọc Minh Anh','Mai','Đào','An','Phương','Trần','Lan','Huy','Hà','TrầnThịNgọcMaiTênThậtDàiKhôngKhoảngTrắng'].map((name,i)=>({uid:'person'+i,name,role:['OWNER','EDITOR','VIEWER'][i]??'COMPANION'}));
 const sent=[],accepts=[],closed=[];
 const writes=[],checks={},memberReads={};
 let gate;
 const past=Date.now()-1000;
 const reads={},resume=Promise.withResolvers(),pending=Promise.withResolvers();
 await page.route('**/v1/**',async r=>{
  const path=new URL(r.request().url()).pathname.slice(3),id=path.split('/')[2];
  const trip={id,title:'Hội An cuối tuần',destination:'Hội An',state:'OPEN',revision:1,timezone:'Asia/Ho_Chi_Minh'};
  if(path.startsWith('/profiles/'))return r.fulfill({json:{handle:id,displayName:'Minh Anh',tastes:[],following:false}});
  if(path.endsWith('/pending-invites')){
    const rows=sent.length===2&&!closed.includes('new/cancel')?[{id:'new',recipient:{handle:'minh_anh',displayName:'Minh Anh'},role:sent[1].role,expiresAt:Date.now()+60000}]:[];
    return r.fulfill({json:list(rows)});
  }
  if(access&&path.startsWith('/trips/')){
    const refuse=(status,code)=>r.fulfill({status,json:{code,requestId:crypto.randomUUID()}});
    if(r.request().method()!=='GET'){
      writes.push(path);
      if(id==='handoff')return r.fulfill({json:{status:'confirmed',revision:2}});
      if(id==='unknown')return refuse(404,'unavailable');
      return refuse(403,'role-denied');
    }
    if(path==='/trips/'+id){
      const count=checks[id]=(checks[id]??0)+1;
      if(count>1){
        await gate.promise;
        if(theme==='dark'&&id!=='handoff')return refuse(404,'unavailable');
      }
      return r.fulfill({json:{trip,role:count===1?'OWNER':id==='handoff'?'EDITOR':'VIEWER',activities:[]}});
    }
    if(path.endsWith('/members')){
      memberReads[id]=(memberReads[id]??0)+1;
      if(id==='roster')return refuse(404,'unavailable');
      return r.fulfill({json:list(id==='handoff'&&checks[id]>1?people.map((m,i)=>i===0?{...m,role:'EDITOR'}:i===2?{...m,role:'OWNER'}:m):people)});
    }
  }
  if(path.startsWith('/invites/')){
   if(path.endsWith('/decline')||path.endsWith('/cancel')){
     assert.equal(r.request().method(),'POST');
     closed.push(path.slice('/invites/'.length));
     return r.fulfill({json:{ok:true}});
   }
   if(path.endsWith('/accept')){
     accepts.push(id);
     if(id==='late')await pending.promise;
   }else if(visit){
     reads[id]=(reads[id]??0)+1;
     if(id==='private'&&reads[id]>1){
       await resume.promise;
       if(reads[id]===2)return r.fulfill({status:theme==='dark'?404:503,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     }
     if(id==='timeout'&&reads[id]===2&&theme==='dark')
       return r.fulfill({status:410,json:{code:'invite-expired',requestId:crypto.randomUUID()}});
     const accepted=id==='timeout'&&reads[id]>1;
     return r.fulfill({json:{tripTitle:'Kỳ nghỉ riêng tư',role:'COMPANION',state:accepted?'accepted':'pending',
       invitedBy:'Linh',expiresAt:id==='skew'?past:Date.now()+(id==='timeout'?1000:900000)}});
   }
   const status=id==='invalid'?404:id==='expired'||id==='race'&&path.endsWith('/accept')?410:200;
   return r.fulfill({status,json:status!==200?{code:'unavailable'}:path.endsWith('/accept')?{id:'demo'}:{tripTitle:'Kỳ nghỉ riêng tư',role:'COMPANION',state:'pending',invitedBy:'Linh',expiresAt:Date.now()+900000}});
  }
  if(path.endsWith('/invites')){
   sent.push(r.request().postDataJSON());return r.fulfill({status:sent.length===1?503:200,json:sent.length===1?{code:'unavailable'}:{id:'new'}});
  }
  const json=path.endsWith('/members')?list(people):path==='/trips/'+id?{trip,role:id==='reader'?'COMPANION':'OWNER',activities:[]}:
    path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
  await r.fulfill({json});
 });
 await page.goto('/community');
 const login=()=>page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const go=id=>page.evaluate(id=>{history.pushState({},'', id);dispatchEvent(new PopStateEvent('popstate'))},id);
 const btn=name=>page.getByRole('button',{name,exact:true});

 if(visit){
   const title=page.locator('.tm-invitation h2').filter({hasText:'Kỳ nghỉ riêng tư'});
   const accept=btn('Chấp nhận');
   const before=variant==='before';
   await go('/invites/private');
   await title.waitFor();
   await changeVisibility(page,true,theme==='light');
   assert.equal(await title.count(),Number(before));
   await changeVisibility(page,false,theme==='light');
   await page.waitForTimeout(350);
   assert.equal(await title.count(),Number(before));
   assert.equal(await accept.count(),Number(before));
   assert.equal(reads.private,before?1:2);
   resume.resolve();
   if(!before){
     if(theme==='dark')await page.getByText(/Lời mời không còn khả dụng/).waitFor();
     else{
       const retry=page.locator('.tm-invitation [role=alert] button');
       await retry.waitFor();
       assert.equal(await title.count(),0);
       await retry.click();
       await title.waitFor();
       assert.equal(reads.private,3);
     }
   }
   if(engine===chromium&&theme==='dark')
     await page.screenshot({path:'.local/launch/v4-invite-visit-'+variant+'.png',animations:'disabled'});
   await go('/invites/timeout');
   await accept.waitFor();
   if(before)await page.waitForTimeout(1300);
   else if(theme==='dark')await page.getByText(/Lời mời đã hết hạn/).waitFor();
   else await btn('Vào chuyến đi').waitFor();
   assert.equal(await accept.count(),Number(before));
   assert.equal(await title.count(),Number(before||theme==='light'));
   assert.equal(reads.timeout,before?1:2);
   if(!before){
     await go('/invites/skew');
     await accept.waitFor();
     await page.waitForTimeout(450);
     assert.equal(reads.skew,2);
     assert(await accept.isEnabled());
   }
   const loaded=page.waitForResponse(r=>r.url().endsWith('/invites/late'));
   await go('/invites/late');
   await loaded;
   const done=page.waitForResponse(r=>r.url().endsWith('/invites/late/accept'));
   await accept.click();
   await page.locator('.tm-invitation a[href="/trips"]').click();
   await page.waitForURL('**/trips');
   pending.resolve();
   assert.equal((await done).status(),200);
   if(before)await page.waitForURL('**/trips/demo/planner');
   await page.waitForTimeout(400);
   assert.equal(new URL(page.url()).pathname,before?'/trips/demo/planner':'/trips');
   assert.deepEqual(accepts,['late']);
   assert.deepEqual(report.errors,[]);
   console.log('PASS invite',engine.name(),theme,variant,reads);
   return;
 }
 const form=page.locator('form').filter({has:btn('Gửi lời mời')});
 const show=async()=>{if(!await form.isVisible())await btn(variant==='before'?'Mời thành viên':'Mời bạn đồng hành').click();await form.waitFor()};
 if(access){
   const before=variant==='before';
   for(const id of ['invite','change','remove','transfer','roster','handoff','unknown']){
     gate=Promise.withResolvers();
     const count=writes.length;
     const target='/trips/'+id;
     const endpoint=id==='roster'?'/members':id==='invite'||id==='unknown'?'/invites':id==='transfer'||id==='handoff'?'/transfer':'/members/person2';
     const done=page.waitForResponse(r=>r.url().endsWith('/v1'+target+endpoint));
     await go(target+'/members');
     if(id!=='roster'){
       await btn('Quản lý Mai').waitFor();
       if(endpoint==='/invites'){
         await show();
         await form.locator('input').fill('minh_anh');
         await btn('Gửi lời mời').click();
       }else{
         await btn('Quản lý Mai').click();
         if(id==='change')await page.locator('.tm-member-actions select').selectOption('EDITOR');
         else{
           await btn(id==='remove'?'Thu hồi':'Chuyển quyền chủ chuyến').click();
           await btn(id==='remove'?'Xác nhận thu hồi':'Xác nhận chuyển quyền').click();
         }
       }
     }
     await (await done).finished();
     await page.waitForTimeout(300);
     assert.equal(writes.length-count,id==='roster'?0:1);
     if(id==='unknown'){
       assert.equal(checks[id],1);
       assert.equal(await form.locator('input').inputValue(),'minh_anh');
       await form.getByText(/Không thể mời tài khoản này/).waitFor();
       continue;
     }
     const stale=await page.locator('.tm-trip-workspace h1:visible, .tm-invite-form:visible, .tm-member:visible, dialog[open]:visible').count();
     console.log('ACCESS',engine.name(),theme,id,checks[id],stale);
     assert.equal(stale>0,before);
     assert.equal(checks[id],before&&id!=='handoff'?1:2);
     gate.resolve();
     if(!before){
       if(id==='handoff')await page.getByText('Vũ Ngọc Minh Anh',{exact:true}).waitFor();
       else if(theme==='dark')await page.locator('.tm-trip-unavailable').waitFor();
       else await page.getByText(/Danh sách thành viên không khả dụng/).waitFor();
       assert.equal(await page.locator('.tm-invite-form, .tm-member-actions, dialog[open]').count(),0);
       if(id!=='handoff')assert.equal(await page.locator('.tm-member').count(),0);
       assert.equal(checks[id],2);
     }
     if(engine===chromium&&theme==='dark'&&id==='invite')
       await page.screenshot({path:'.local/launch/v4-member-access-'+variant+'.png',animations:'disabled'});
     if(before&&['remove','transfer'].includes(id))await btn('Hủy').click();
   }
   assert.deepEqual(report.errors,[]);
   console.log('PASS members',engine.name(),theme,variant,memberReads);
   return;
 }
 await go('/trips/demo/members');await page.getByText('Vũ Ngọc Minh Anh',{exact:true}).waitFor();
 if(variant==='after'){
   // Recreate the history state supplied by the profile shortcut.
   await page.evaluate(()=>{
     history.pushState({key:'profile-invite',usr:{inviteHandle:'minh_anh'}},'',location.href);
     dispatchEvent(new PopStateEvent('popstate'));
   });
   await form.getByText('Minh Anh',{exact:true}).waitFor();
   assert.equal(await form.locator('input').inputValue(),'minh_anh');
   await btn('Đóng').click();
   await form.waitFor({state:'detached'});
   assert.equal(await page.evaluate(()=>history.state?.usr?.inviteHandle),undefined);
   assert.equal(sent.length,0);
 }
 for(const width of [1536,...widths]){
  await page.setViewportSize({width,height:width===1536?694:844});await show();await page.waitForTimeout(100);
  const row=await form.evaluate(el=>({width:innerWidth,form:el.clientWidth,overflow:document.documentElement.scrollWidth-innerWidth}));
  report.matrix.push(row);
  if([320,390,768,1536].includes(width)){await shot('members-'+width);await form.scrollIntoViewIfNeeded();await shot('form-'+width);await page.evaluate(()=>window.scrollTo(0,0));}
 }
 if(variant==='after'){
  assert.deepEqual(report.matrix.filter(x=>x.form>640||x.overflow||x.form<220),[]);
  await page.setViewportSize({width:390,height:844});await show();
  await form.locator('input').fill(' @Minh_Anh ');
  await form.getByText('Minh Anh',{exact:true}).waitFor();
  await btn('Chỉnh sửa').click();
  await form.locator('textarea').fill('  Đi cùng mình nhé!  ');
  await btn('Gửi lời mời').click();await form.locator('[role=alert]').waitFor();
  await btn('Gửi lời mời').click();await page.getByText(/Đã gửi/).waitFor();
  assert.equal(sent[0].handle,'minh_anh');assert.deepEqual(sent[0],sent[1]);report.retry=true;
  assert.equal(sent[1].role,'EDITOR');
  assert.equal(sent[1].note,'Đi cùng mình nhé!');
  const cancel=btn('Thu hồi lời mời @minh_anh');
  await cancel.waitFor();
  await shot('sent');
  await show();
  await form.locator('input').fill('minh_anh');
  await form.getByText(/Đã có lời mời đang chờ/).waitFor();
  assert.equal(await btn('Gửi lời mời').isDisabled(),true);
  await btn('Đóng').click();
  await cancel.click();await btn('Xác nhận thu hồi').click();
  await cancel.waitFor({state:'detached'});
  assert.equal(sent.length,2);
  assert.deepEqual(closed,['new/cancel']);
  await btn('Quản lý Mai').click();await btn('Thu hồi').click();await btn('Xác nhận thu hồi').waitFor();await shot('revoke');await btn('Hủy').click();
  await go('/trips/reader/members');await page.locator('.tm-invite-form').waitFor({state:'detached'});await page.getByText('Vũ Ngọc Minh Anh',{exact:true}).waitFor();
  assert.equal(await btn('Quản lý Mai').count(),0);
 }
 for(const width of [320,390,768,1536]){
  await page.setViewportSize({width,height:width===1536?694:844});
  await go('/invites/invalid');
  const verify=async()=>{
   await page.getByText(/Lời mời không còn khả dụng/).first().waitFor();
   assert.equal(await page.getByText('Kỳ nghỉ riêng tư').count(),0);
   if(variant==='after')await page.locator('main a[href="/trips"]').first().waitFor();
  };
  await verify();await shot('invalid-'+width);
  if(variant==='after'){
   await page.reload();await login();await verify();
   await page.locator('.tm-invitation a[href="/trips"]').click();await page.waitForURL('**/trips');await page.goBack();await verify();
  }
 }
 if(variant==='after'){
  await go('/invites/expired');await page.getByText(/Lời mời đã hết hạn/).waitFor();
  await go('/invites/race');await btn('Chấp nhận').click();await page.getByText(/Lời mời đã hết hạn/).waitFor();
  assert.equal(await page.getByText('Kỳ nghỉ riêng tư').count(),0);await shot('expired');
  await go('/invites/declinable');
  await btn('Từ chối').click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Từ chối'}).click();
  await page.getByText('Bạn đã từ chối lời mời.').waitFor();
  assert.deepEqual(closed,['new/cancel','declinable/decline']);
  assert.equal(await btn('Chấp nhận').count(),0);
  await go('/invites/valid');await btn('Chấp nhận').waitFor();await shot('valid');await btn('Chấp nhận').click();
  await page.waitForURL('**/trips/demo/planner');assert.deepEqual(accepts,['race','valid']);report.accepts=accepts;
 }
 assert.deepEqual(report.errors,[]);
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');console.log(engine.name(),theme,report.matrix[0]);
 } finally {await browser.close()}
}
try{
 await server.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }
}finally{await server.close()}
