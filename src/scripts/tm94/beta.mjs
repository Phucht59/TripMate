import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {ownerOf} from './trip-fixture.mjs';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';

export async function run({p,record,shot,login,browser,f,baseURL}){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
 assert(usesFirebaseEmulators());
 const owner=await ownerOf(p), reviewer=await login(3), other=await login(6);
 const path='/v1/account/beta';
 const db=getFirebaseAdmin().db;
 const account=db.doc('beta2Volunteers/beta2-demo-owner');
 const stats='/v1/beta/summary';
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(17000);
 async function snapshot(name){
   await p.waitForTimeout(400);
   await shot(p,name);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow');
 }
 try{
   await call(owner,stats,undefined,'GET',403);
   assert.equal((await call(reviewer,path)).ineligible,true);
   await call(reviewer,path,{action:'join',version:'initial'},'POST',403);
   assert.equal((await call(reviewer,stats)).participants,0);
   // Reproduce opening a shared link in a clean browser. Signing in must
   // restore the exact section and must never implicitly enroll the visitor.
   for(const width of [390,1440]){
     const mobile=width<700;
     const guest=await browser.newContext({baseURL,ignoreHTTPSErrors:true,isMobile:mobile,hasTouch:mobile,
       viewport:{width,height:mobile?844:900},locale:'vi-VN',colorScheme:mobile?'light':'dark'});
     try{
       const tab=await guest.newPage();
       tab.setDefaultTimeout(15000);
       const actions=[];
       tab.on('pageerror',e=>errors.push(e.message));
       tab.on('request',req=>{
         if(new URL(req.url()).pathname===path)actions.push(req.method());
       });
       await tab.goto('/settings/privacy#beta');
       const card=tab.locator('#beta');
       const proceed=card.getByRole('link',{name:'Đăng nhập để tiếp tục'});
       await proceed.waitFor();
       await card.locator('img').evaluate(img=>img.decode());
       assert.equal(await card.count(),1);
       const heading=card.getByRole('heading',{name:'Trải nghiệm thử TripMate',exact:true});
       assert(await heading.evaluate(n=>{
         const bounds=n.getBoundingClientRect();
         return bounds.top>=0 && bounds.bottom<innerHeight &&
            n.contains(document.elementFromPoint(bounds.left+10,bounds.top+bounds.height/2));
       }));
       assert(await proceed.evaluate(n=>n.getBoundingClientRect().bottom<innerHeight-65));
       assert.equal(await tab.locator('.tm-privacy-actions').count(),0);
       assert.equal(await card.getByRole('button',{name:'Tham gia thử nghiệm'}).count(),0);
       await shot(tab,'guest-'+width);
       assert.deepEqual(actions,[]);
       await proceed.click();
       await tab.locator('[name=email]').fill(f.accounts[0]);
       await tab.locator('[name=password]').fill(f.password);
       await tab.getByRole('button',{name:'Đăng nhập',exact:true}).click();
       await tab.waitForURL('**/settings/privacy#beta');
       const consent=card.getByRole('button',{name:'Tham gia thử nghiệm'});
       await consent.waitFor();
       assert(await consent.evaluate(n=>n.getBoundingClientRect().bottom<innerHeight-65));
       assert(actions.includes('GET') && actions.every(method=>method==='GET'));
       assert(!(await call(owner,path)).joined);
       await shot(tab,'signed-'+width);
       await record({width,guestInvite:true,returnToBeta:true,automaticEnrollment:false});
     }finally{await guest.close()}
   }
   for(const width of [390,1440]){
     await p.setViewportSize({width,height:width===390?844:900});
     await p.emulateMedia({colorScheme:width===390?'light':'dark'});
     const box=p.locator('#beta');
     await p.goto('/settings/privacy#beta');
     const join=box.getByRole('button',{name:'Tham gia thử nghiệm'});
     await join.waitFor();
     const initial=await call(owner,path);
     assert(!initial.joined);
     await call(owner,path,{action:'visit',version:initial.version,module:'community'},'POST',409);
     await snapshot('entry-'+width);
     assert(await join.evaluate(n=>n.getBoundingClientRect().bottom<innerHeight-65));
     await join.click();
     await box.getByText('Cảm ơn bạn đã tham gia.').waitFor();
     const state=await call(owner,path);
     assert(state.joined);
     await call(owner,path,{action:'visit',version:state.version,module:'community',text:'leak'},'POST',422);
     assert.equal((await call(other,path)).joined,undefined);
     const start=performance.now();
     await p.goto('/community',{waitUntil:'domcontentloaded'});
     await p.locator('.tm-feed .tm-post').first().waitFor();
     const feedMs=Math.round(performance.now()-start);
     await p.waitForTimeout(3000);
     const next=await call(owner,path);
     assert(next.used.includes('community'));
     await p.locator('.tm-feed a[href="/settings/privacy#beta"]').last().click();
     await p.waitForURL('**/settings/privacy#beta');
     await box.locator('select[name=area]').selectOption('community');
     await box.locator('select[name=rating]').selectOption('7');
     await box.getByRole('button',{name:'Gửi đánh giá'}).click();
     await box.getByText('Đã lưu đánh giá.').waitFor();
     await snapshot('rated-'+width);
     const summary=await call(reviewer,stats);
     assert.equal(summary.participants,1);
     assert.equal(summary.d7,null);
     assert.deepEqual(summary.ratings.find(r=>r.module==='community'),{module:'community',count:1,average:null});
     assert(!JSON.stringify(summary).includes(state.version));
     const exportData=await call(owner,'/v1/account/export?group=beta');
     assert.equal(exportData.items[0].ratings[0].score,7);
     await box.getByRole('button',{name:'Rời chương trình và xóa kết quả'}).click();
     await box.getByText('Đã xóa dữ liệu thử nghiệm của bạn.').waitFor();
     await call(owner,path,{action:'visit',version:state.version,module:'community'},'POST',409);
     assert.deepEqual(Object.keys((await account.get()).data()),['version']);
     assert.equal((await call(reviewer,stats)).participants,0);
     await record({width,feedMs,private:true,withdrawn:true,errors});
   }
   assert.deepEqual(errors,[]);
 }catch(error){await shot(p,'failure');throw error}
 finally{await other.tab.context().close();await reviewer.tab.context().close()}
}
