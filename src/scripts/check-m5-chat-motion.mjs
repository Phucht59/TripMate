// Late message receipts, user navigation and the first visible message in a live demo chat.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
const engines=[['edge',chromium,{channel:'msedge'}],['chrome',chromium,{channel:'chrome'}],['firefox',firefox,{}],['webkit',webkit,{}]];
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
async function login(browser,baseURL,f,index,errors,engine){
  const page=await browser.newPage({baseURL,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block',viewport:{width:390,height:844}});
  page.setDefaultTimeout(14000);
  await page.route(url=>url.hostname!=='127.0.0.1',r=>r.abort());
  const incoming=page.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await page.goto('/trips');await page.locator('[name=email]').fill(f.accounts[index]);await page.locator('[name=password]').fill(f.password);
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const headers={authorization:(await incoming).headers().authorization};
  const call=async(url,data)=>{
    const r=await page.request.fetch(url,{headers,method:data?'POST':'GET',data});assert.equal(r.status(),200);
    return r.json();
  };
  page.on('pageerror',e=>errors.push({engine,error:e.name.slice(0,25)}));
  return {page,call};
}
async function check(owner,other,row,out,f){
  const {page:p,call}=owner;
  const room=(await call('/v1/inbox')).items.find(item=>item.kind==='trip' && item.tripId===f.privateTripId);
  const endpoint='/v1/inbox/'+room.id+'/messages';
  const phrases=['Tối nay hẹn ở phố cổ nhé.','Đừng quên mang nước cho đoạn đường đi bộ.','Mình chọn đường ven sông để cả nhóm dễ gặp nhau.','Hẹn nhau ở gần cổng chợ nhé.'];
  const send=text=>other.call(endpoint,{messageId:key(),operationId:key(),text,attachment:null});
  const page=await call(endpoint);
  if(page.items.length<18)for(let i=0;i<28;i++)await send(phrases[i%4]);
  await p.emulateMedia({colorScheme:row.reduced?'dark':'light',reducedMotion:row.reduced?'reduce':'no-preference'});
  await p.setViewportSize({width:row.reduced?350:1440,height:row.reduced?740:760});
  await p.addInitScript(()=>{
    window.chatTransitions=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(...args){
      const a=animate.apply(this,args);
      if(this.matches('.tm-chat-list,.tm-inbox-thread,.tm-chat-sending,.tm-chat-bubble')){
        window.chatTransitions.push({part:this.classList[0],duration:a.effect.getTiming().duration});
      }
      return a;
    };
  });
  await p.waitForTimeout(500);await p.goto('/inbox/'+room.id);
  const list=p.locator('.tm-chat-list');
  const input=p.locator('.tm-chat-composer textarea');
  const submit=p.locator('.tm-chat-composer button[aria-label="Gửi"]');
  await input.waitFor();await list.locator('article').nth(10).waitFor();await p.waitForTimeout(400);
  const late=({edge:'Mình đợi ở bờ sông.',chrome:'Hẹn cả nhóm ở đầu cầu.',firefox:'Có ai đến chợ chưa?',webkit:'Mình sẽ đến lúc sáu giờ.'})[row.engine];
  const next='Tin tiếp theo còn đang viết.';
  const gate=Promise.withResolvers(),waiting=Promise.withResolvers();
  let posts=0,submitted,mode='late',committed=false;
  p.on('request',request=>{
    if(new URL(request.url()).pathname===endpoint && request.method()==='POST'){
      posts++;submitted=request.postDataJSON();
    }
  });
  await p.route('**'+endpoint,async r=>{
    if(r.request().method()!=='POST')return r.continue();
    if(mode==='lost' || mode==='failed'){
      if(mode==='lost')committed=(await r.fetch()).status()===200;
      return r.fulfill({status:503,json:{code:'authority-unavailable'}});
    }
    waiting.resolve();
    await gate.promise;
    await r.continue();
  });
  await input.fill(late);await submit.click();
  await p.locator('.tm-chat-sending').first().waitFor();
  const timer=setTimeout(()=>waiting.reject(Error('missing message')),9000);
  let anchor;
  try{
    await waiting.promise;
    await input.fill(next);
    assert(await submit.isDisabled());
    await list.evaluate(el=>{el.scrollTop=el.scrollHeight*.10;});
    await p.waitForTimeout(250);
    const locate=el=>{
      const box=el.getBoundingClientRect();
      const first=[...el.querySelectorAll('[data-message-id]')].find(n=>n.getBoundingClientRect().bottom>box.top);
      return {id:first.dataset.messageId,top:first.getBoundingClientRect().top-box.top,remaining:el.scrollHeight-el.clientHeight-el.scrollTop};
    };
    anchor=await list.evaluate(locate);
    assert(anchor.remaining>150);
    if(row.engine==='edge')await p.screenshot({path:out+'pending.png'});
  }finally{clearTimeout(timer);gate.resolve();}
  await p.locator('.tm-chat-sending').first().waitFor({state:'hidden'});
  await p.waitForTimeout(800);
  const state=await list.evaluate((el,anchor)=>{
    const found=[...el.querySelectorAll('[data-message-id]')].find(n=>n.dataset.messageId===anchor.id);
    return {retained:!!found,delta:found?Math.round(found.getBoundingClientRect().top-el.getBoundingClientRect().top-anchor.top):null,
      remaining:Math.round(el.scrollHeight-el.clientHeight-el.scrollTop)};
  },anchor);
  row.late={...state,writes:posts,draft:(await input.inputValue())===next};
  if(row.engine==='edge')await p.screenshot({path:out+'after.png'});
  const sent=await call(endpoint),received=await other.call(endpoint);
  assert.equal(sent.items.filter(m=>m.clientMessageId===submitted.messageId && m.text===late).length,1);
  assert.equal(received.items.filter(m=>m.text===late).length,1);
  assert(!received.items.some(m=>!m.mine && 'clientMessageId' in m));
  assert(!sent.items.some(m=>!m.mine && 'clientMessageId' in m));
  row.late.oneEach=true;
  const catchup=p.locator('.tm-chat-catchup');
  row.late.badge=await catchup.isVisible();
  if(row.engine==='chrome')await p.screenshot({path:out+'narrow.png'});
  if(row.late.badge)await catchup.click();
  await list.getByText(late,{exact:true}).first().waitFor();
  await p.waitForTimeout(300);
  row.transitions=await p.evaluate(()=>window.chatTransitions);
  row.late.caughtUp=await list.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop<8);
  const failure=p.locator('.tm-send-failure');
  const scrollUp=()=>list.evaluate(el=>{
    el.scrollTop=el.scrollHeight*.15;
    return el.scrollTop;
  });
  // The authority wrote the message but the client received an error.
  mode='lost';
  const lost='Mình có mang thêm nước. '+late;
  await input.fill(lost);
  const start=await scrollUp();
  await submit.click();
  await catchup.waitFor();
  await failure.waitFor({state:'hidden'});
  await p.waitForTimeout(350);
  const confirmed=submitted;
  const saved=(await call(endpoint)).items.filter(m=>m.clientMessageId===confirmed.messageId);
  row.lost={committed,writes:posts-1,matches:saved.length,empty:!(await input.inputValue()),
    delta:Math.round(await list.evaluate(el=>el.scrollTop)-start)};
  assert(committed && posts===2 && saved.length===1 && saved[0].text===lost && row.lost.empty && Math.abs(row.lost.delta)<4);
  await catchup.click();
  await list.getByText(lost,{exact:true}).waitFor();
  await p.waitForTimeout(300);
  // Same text, different ID and this time the write never reached the server.
  mode='failed';
  await input.fill(lost);
  const beforeRetry=await scrollUp();
  await submit.click();
  await failure.waitFor();
  const failed=submitted;
  await p.waitForTimeout(600);
  assert(failed.messageId!==confirmed.messageId && await failure.isVisible() && !(await catchup.isVisible()));
  assert.equal(await input.inputValue(),lost);
  mode='retry';
  await failure.getByRole('button',{name:'Thử lại'}).click();
  await catchup.waitFor();
  assert.deepEqual(failed,submitted);
  const seen=await other.call(endpoint);
  row.retry={sameBody:true,attempts:posts-2,matchingText:seen.items.filter(m=>m.text===lost).length,
    delta:Math.round(await list.evaluate(el=>el.scrollTop)-beforeRetry)};
  assert(posts===4 && row.retry.matchingText===2 && Math.abs(row.retry.delta)<4);
  assert(!seen.items.some(m=>!m.mine && 'clientMessageId' in m));
  await catchup.click();
  await list.getByText(lost,{exact:true}).nth(1).waitFor();
  await p.waitForTimeout(400);
  // Start at the newest message, then move up after POST but before
  // the replacement page reaches the browser.
  const last='Gặp nhau ở cổng phía nam. '+late;
  const holding=Promise.withResolvers(),release=Promise.withResolvers();
  const holdRead=async r=>{
    if(r.request().method()!=='GET')return r.fallback();
    holding.resolve();
    await release.promise;
    await r.fallback();
  };
  await p.route('**'+endpoint,holdRead);
  await input.fill(last);
  const deadline=setTimeout(()=>holding.reject(Error('no revalidation')),10000);
  let reading;
  try{
    await submit.click();
    await holding.promise;
    await scrollUp();
    await p.waitForTimeout(280);
    reading=await list.evaluate(el=>{
      const top=el.getBoundingClientRect().top;
      const first=[...el.querySelectorAll('[data-message-id]')].find(n=>n.getBoundingClientRect().bottom>top);
      return {id:first.dataset.messageId,y:first.getBoundingClientRect().top-top};
    });
  }finally{clearTimeout(deadline);release.resolve();}
  await p.waitForTimeout(1100);
  await p.unroute('**'+endpoint,holdRead);
  row.duringRead=await list.evaluate((el,point)=>{
    const first=[...el.querySelectorAll('[data-message-id]')].find(n=>n.dataset.messageId===point.id);
    return {retained:!!first,delta:first?Math.round(first.getBoundingClientRect().top-el.getBoundingClientRect().top-point.y):null,
      remaining:Math.round(el.scrollHeight-el.clientHeight-el.scrollTop)};
  },reading);
  row.duringRead.badge=await catchup.isVisible();
  if(row.duringRead.badge)await catchup.click();
  await list.getByText(last,{exact:true}).waitFor();
}
export async function checkChatMotion({baseURL,out,f}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const runs=[],errors=[];
  for(const [engine,driver,options] of engines){
    const browser=await driver.launch({headless:true,...options});
    const row={engine,version:browser.version(),reduced:['chrome','webkit'].includes(engine)};
    runs.push(row);
    let owner;
    try{
      owner=await login(browser,baseURL,f,0,errors,engine);
      const other=await login(browser,baseURL,f,1,errors,engine);
      await check(owner,other,row,out,f);
      console.log('checked',engine);
    }catch(e){
      const location=e.stack?.split('\n').find(t=>t.includes('check-m5-chat-motion'))?.split(':').slice(-2).join(':');
      errors.push({engine,error:e.name,location});
      console.error(engine,location,e.message.slice(0,145));
      await owner?.page.screenshot({path:out+engine+'-error.png'}).catch(()=>{});
    }finally{await browser.close();}
  }
  await writeFile(out+'result.json',JSON.stringify({runs,errors},null,2)+'\n');
  assert.equal(errors.length,0);
  for(const {late,reduced,transitions,duringRead} of runs){
    assert(duringRead.retained && Math.abs(duringRead.delta)<4 && duringRead.remaining>120 && duringRead.badge);
    assert.deepEqual(transitions,reduced?[]:[
      {part:'tm-chat-list',duration:200},{part:'tm-chat-sending',duration:160},{part:'tm-chat-bubble',duration:180},
    ]);
    assert(late.retained && Math.abs(late.delta)<4 && late.remaining>120);
    assert(late.writes===1 && late.draft && late.oneEach && late.badge && late.caughtUp);
  }
}
