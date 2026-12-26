import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {guideBand} from '../../services/api/src/trip-sharing.ts';
import {jobRef,itemRef,sourceRef} from '../../services/api/src/disc/outbox.ts';
import {processJob} from '../../services/api/src/disc/worker.ts';
import {simulatedGuide} from '../disc/supply-v2.mjs';
import {call} from '../m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function run({p,login,record,shot,wait}){
 assert.ok(usesFirebaseEmulators());
 const {db}=getFirebaseAdmin();
 const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
 await p.goto('/trips');
 const reader={tab:p,headers:{authorization:(await incoming).headers().authorization}};
 const writer=await login(1);
 await p.bringToFront();p.setDefaultTimeout(9000);
 const button=name=>p.getByRole('button',{name,exact:true}).first();
 const tab=name=>p.locator('.tm-explore-filters').getByRole('button',{name,exact:true});
 const grid=async n=>p.waitForFunction(n=>document.querySelectorAll('.tm-moment').length===n,n,{timeout:9000});
 const ids=()=>p.locator('.tm-moment').evaluateAll(els=>els.map(el=>el.dataset.result).sort());
 const open=async()=>{await p.goto('/explore');await grid(20)};
 const guide='Cẩm nang',post='Bài viết';
 try{
  await p.setViewportSize({width:390,height:844});
  await open();
  for(const type of [post,guide]){
   await tab(type).click();await button('Xem gợi ý của TripMate').waitFor();
   await grid(0);await p.locator('.tm-catalog-rule').waitFor();
   await shot(p,type===post?'posts-empty':'guides-empty');
   await button('Xem gợi ý của TripMate').click();await grid(20);
  }
  const range=[1000000,1000001,undefined], guides=[];
  for(const total of range){
   const {id}=await call(writer,'/v1/guides',{...simulatedGuide,title:simulatedGuide.title+' · '+(guides.length+1),operationId:key(),distribute:true});
   // Standalone guides have no cost field. Seed the same public band as trip sharing.
   if(total)await sourceRef(db,'guide',id).update({costRange:guideBand(total)});
   guides.push(id);
  }
  await wait(650);
  for(const id of guides)assert.equal((await processJob(db,jobRef(db,'guide',id).id)).result,'ready');
  await tab(guide).click();await grid(3);await shot(p,'guides-all');
  const select=p.locator('.tm-guide-budget select');
  const counts=[];
  for(const [value,n] of [['1000000',1],['2000000',2],['5000000',2],['10000000',2],['0',3]]){
   await select.selectOption(value);await grid(n);
   assert.deepEqual(await ids(),guides.slice(0,n).map(i=>'guide-'+i).sort());
   if(n===1)await shot(p,'guides-cap');counts.push(n);
  }
  await select.selectOption('1000000');await button('Xóa mọi bộ lọc').click();await grid(20);
  await tab(guide).click();await grid(3);assert.equal(await select.inputValue(),'0');
  await record({id:'TM-032',empty:true,alternative:true,range:range.map(t=>guideBand(t)?.max??null),counts,cleared:true});
  const body='Bánh mì Hội An cho chuyến đi sớm. Mình ghé lúc 6h, nên hỏi nhân trước khi đặt để có phần chay và xin để riêng rau khi mang theo.';
  const create=async(visibility,body,placeIds)=>(await call(writer,'/v1/community',{body,kind:'status',visibility,placeIds,mediaIds:[],guideId:null,operationId:key(),...(visibility==='public'?{distribute:true}:{})})).id;
  const good=await create('public',body,['hoi-an']), thin=await create('public','Bánh mì',[]), secret=await create('private',body,['hoi-an']);
  await wait(650);
  for(const id of [good,thin])await processJob(db,jobRef(db,'post',id).id);
  const listed=async id=>(await itemRef(db,'post',id).get()).get('listed')===true;
  assert.ok(await listed(good));assert.ok(!(await listed(thin)));assert.ok(!(await listed(secret)));
  const path='/v1/community?mode=discovery';
  const check=async expected=>{
   for(const q of ['','banh mi','bánh mì']){
    const reply=await call(reader,path+(q?'&query='+encodeURIComponent(q):''));
    assert.deepEqual(reply.items.map(x=>x.id),expected);
   }
  };
  await check([good]);await tab(post).click();await grid(1);assert.deepEqual(await ids(),['post-'+good]);await shot(p,'eligible');
  // Headless contexts emulate persistent focus. Drive only the OS focus boundary.
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await call(writer,'/v1/posts/'+good,{operationId:key(),baseRevision:0,visibility:'public',body,distribute:false},'PATCH');
  await check([]);assert.ok(!await listed(good));
  await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await button('Xem gợi ý của TripMate').waitFor();
  await grid(0);await p.locator('.tm-explore-search input').fill('bánh mì');await button('Xem mọi bài viết').waitFor();await grid(0);
  await shot(p,'withdrawn');await record({id:'TM-033',empty:true,alternative:true,valid:1,thin:0,private:0,withdrawn:0,queries:3,oldTab:'simulated window focus'});
 }catch(e){await shot(p,'failure');throw e}
}
