import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

export async function reviewDiscovery({p,wait,login,baseURL,f}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const mode=process.env.TRIPMATE_M6_QA;
  assert(['before','after','journey','preview','density','matrix','pixel','film','timings','routes','recovery'].includes(mode));
  const dir='.local/m6/'+mode+'/';
  await mkdir(dir,{recursive:true});
  p.on('pageerror',error=>console.log('M6 error',error.stack?.slice(0,1100)));
  const metrics={version:p.context().browser().version(),mode,requests:[],screens:[],search:{}};
  p.on('response',r=>{
    const path=new URL(r.url()).pathname;
    if(path.startsWith('/v1/'))metrics.requests.push([path,r.status()]);
  });
  const shot=async(name)=>{
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.loading!=='lazy').map(i=>i.decode().catch(()=>{})))});
    await wait(300);
    const stats=await p.evaluate(()=>{
      const at=s=>{const el=document.querySelector(s);if(!el)return;const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height].map(Math.round)};
      return {path:location.pathname,overflow:document.documentElement.scrollWidth-innerWidth,hero:at('.tm-place-hero img'),chapters:at('.tm-place-page .tm-page-tabs,.tm-place-index'),cards:document.querySelectorAll('.tm-moment').length,shifts:window.m0?.filter(([t])=>t==='layout-shift')};
    });
    metrics.screens.push({name,...stats});
    await p.screenshot({path:dir+name+'.png'});
    console.log(name,stats.path,stats.hero,stats.chapters);
    await writeFile(dir+'report.json',JSON.stringify(metrics,null,2)+'\n');
  };
  if(['matrix','film','pixel'].includes(mode)){
    const {runScreens}=await import('./m6-screens.mjs');
    await runScreens({mode,dir,p,login,baseURL,f});
    return;
  }
  if(mode==='recovery'){
    const {recovery}=await import('./m6-recovery.mjs');
    try{return await recovery({p,login,shot,metrics,wait})}
    catch(error){console.error(error.stack?.slice(0,820));await shot('failure');throw error}
  }
  if(mode==='routes'){
    const {runRoutes}=await import('./m6-routes.mjs');
    try{return await runRoutes({p,login,shot,metrics,wait})}
    catch(error){console.error(error.stack?.slice(0,820));await shot('failure');throw error}
  }
  if(mode==='timings'){
    const {runTimings}=await import('./m6-timings.mjs');
    return runTimings({p,login,shot,metrics,wait});
  }
  if(mode==='density'){
    const {testDensity}=await import('./m6-density.mjs');
    try{return await testDensity({p,login,shot,metrics,wait})}
    catch(error){console.error(error.stack?.slice(0,750));await shot('failure');throw error}
  }
  if(mode==='journey'||mode==='preview'){
    const {pilot,call}=await import('./m6-pilot.mjs');
    const actors=await pilot({p,login});
    if(mode==='preview'){
      await actors.writer.tab.goto('/places/ha-long');
      await p.goto('/explore');
      if(process.env.TRIPMATE_M12_PREVIEW==='on'){
        await p.locator('.tm-explore-search input').waitFor();
        await p.locator('.tm-data-suggest').first().waitFor();
        await actors.writer.tab.locator('.tm-place-index').waitFor();
        assert.notEqual(p.context(),actors.writer.tab.context());
        await p.bringToFront();
        console.log('TripMate M12 · Hai phiên thử trên máy. Linh mở Khám phá, Minh mở Hạ Long. Đóng cả hai cửa sổ để dừng.');
        if(process.argv.includes('--preview-smoke'))return;
      }else console.log('TripMate M6 · Emulator · Linh và Minh. Đóng cả hai cửa sổ để dừng.');
      await Promise.all([p,actors.writer.tab].map(page=>page.waitForEvent('close',{timeout:0})));
      return;
    }
    try{return await journey({p,call,...actors,shot,metrics,wait})}
    catch(error){console.error(p.url(),metrics.requests.slice(-10),await p.locator('body').innerText().then(t=>t.slice(0,620)));await shot('error');throw error;}
  }
  const list=p.locator('.tm-moments a[href="/places/ha-long"],.tm-discovery-main a[href="/places/ha-long"]').first();
  for(const width of [1440,390]){
    const height=width===390?844:900;
    await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:'dark'});
    await p.goto('/explore');await list.waitFor();await wait(600);
    await shot('explore-'+width);
    for(const q of ['kayak','cao lầu','Cà phê Tùng','ha long']){
      const arrived=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/places' && new URL(r.url()).searchParams.get('query')===q);
      await p.locator('input[type=search]').first().fill(q);
      const res=await arrived;metrics.search[q]=(await res.json()).items.map(i=>i.id);
      await wait(400);
      if(q==='ha long')await shot('single-'+width);
    }
    await list.click();await p.locator('.tm-place-intro').first().waitFor();await wait(400);
    await shot('place-'+width);
    if(mode==='after'){
      await p.locator('.tm-photo-launch').click();await p.locator('.tm-full-frame img').waitFor();
      await shot('album-'+width);
      await p.keyboard.press('ArrowRight');
      await p.getByText(/2 \/ 4 · Vách đá/).waitFor();
      await p.keyboard.press('ArrowLeft');
      await p.getByText(/1 \/ 4 · Vịnh/).waitFor();
      await p.keyboard.press('Escape');
      await p.locator('dialog').waitFor({state:'hidden'});
      assert.equal(new URL(p.url()).pathname,'/places/ha-long');
      await p.locator('.tm-angle-switch button').nth(1).click();
      await p.locator('.tm-photo-launch').click();
      await p.getByText(/2 \/ 4 · Vách đá/).waitFor();
      await p.goBack();await p.locator('dialog').waitFor({state:'hidden'});
      assert.equal(new URL(p.url()).pathname,'/places/ha-long');
      await p.locator('.tm-place-index>button').first().click();await p.locator('.tm-chapter-links').waitFor();
      await shot('chapters-'+width);await p.keyboard.press('Escape');
      await p.locator('dialog').waitFor({state:'hidden'});
    }
    await p.goBack();await list.waitFor();
    assert.equal(await p.locator('input[type=search]').first().inputValue(),'ha long');
    await p.locator('input[type=search]').first().fill('');
    const link=p.locator('.tm-moment[data-kind="post"] a').filter({hasText:'Hạ Long buổi sáng'}).first();
    await link.waitFor();await link.click();await wait(800);await shot('story-'+width);
    if(mode==='after'){
      await p.locator('.tm-place-story').waitFor();
      const rect=await p.locator('.tm-story-copy').first().boundingBox();
      assert(rect && rect.y>=0 && rect.y<height-68,'Selected story must be in the first viewport');
      assert.match(p.url(),/places\/ha-long\?post=/);
      const id=new URL(p.url()).searchParams.get('post');
      const bad=await p.request.get('/v1/posts/'+id+'?reader=1&placeId=hoi-an');
      assert.equal(bad.status(),404);
      await p.reload();await p.locator('.tm-place-story').getByText(/Hạ Long buổi sáng/).waitFor();
      await p.getByRole('link',{name:'Thảo luận',exact:true}).first().click();
      await p.locator('dialog[open]').waitFor();await p.keyboard.press('Escape');await p.locator('.tm-place-story').waitFor();
      await p.goto('/explore');
      await p.locator('input[type=search]').first().fill('kayak');
      const tip=p.locator('a[href^="/places/ha-long?note="]').first();
      await tip.waitFor();await shot('kayak-'+width);await tip.click();
      await p.locator('article[data-match=true]').waitFor();await shot('note-'+width);
      await p.locator('.tm-place-index>button').first().click();
      await p.locator('.tm-chapter-links button').filter({hasText:'Cẩm nang'}).click();
      const day=p.locator('.tm-guide-mention a').first();await day.waitFor();await shot('guides-'+width);
      const expectedDay=new URL(await day.getAttribute('href'),p.url()).searchParams.get('day');
      await day.click();
      const active=p.locator('.tm-guide-route .tm-chapters [aria-pressed="true"]');
      await active.waitFor();
      assert.match((await active.textContent()).trim(),new RegExp(expectedDay));
      await p.goBack();await p.locator('.tm-guide-mention').first().waitFor();await wait(300);
      await p.goto('/explore');await p.locator('input[type=search]').first().fill('');
    }
  }
}

async function journey({p,call,reader,writer,story,question,multi,secret,shot,metrics,wait}){
  const article='/places/ha-long?post='+story.id;
  metrics.tests=[];
  const ok=s=>{metrics.tests.push(s);console.log('M6',s)};
  const denied=async url=>call(reader,url,undefined,'GET',404);
  const post='/v1/posts/'+story.id;
  await denied('/v1/posts/'+secret+'?reader=1&placeId=ha-long');
  await denied(post+'?reader=1&placeId=da-lat');
  await denied(post+'?reader=1&placeId=ha-long&photoId=unknown');
  const listing='/v1/community?mode=discovery';
  assert.equal((await call(reader,listing+'&query=m6private')).items.length,0);
  const allowed=await call(reader,listing+'&placeId=ha-long');
  assert(!allowed.items.some(item=>item.id===secret));
  assert(allowed.items.some(item=>item.id===question));
  assert.equal(allowed.items.find(item=>item.id===story.id).sharedVisit,'ha-long');
  assert.equal(allowed.items.find(item=>item.id===question).sharedVisit,undefined);
  assert.equal((await call(reader,'/v1/posts/'+multi+'?reader=1')).sharedVisit,undefined);
  ok('authorized posts, private exclusion, URL bindings');
  await p.setViewportSize({width:390,height:844});
  await p.goto('/explore');
  const tile=p.locator('.tm-moment[data-feed-id="'+story.id+'"] a').first();
  await tile.waitFor();await tile.scrollIntoViewIfNeeded();await tile.click();
  await p.waitForURL('**'+article);
  await p.locator('.tm-place-story figure img').waitFor();
  await shot('read-mobile');
  await p.locator('.tm-place-story figure button').last().click();
  await p.getByText(/Khoảng sáng giữa các đảo/).first().waitFor();
  assert.equal(new URL(p.url()).searchParams.get('photo'),story.mediaIds[2]);
  await shot('third');
  await p.setViewportSize({width:1440,height:900});await shot('read-desktop');
  const saved=async(actor,kind,id)=>!!(await call(actor,'/v1/saved/'+kind+'/'+id))?.available;
  const toggle=async(selector,value)=>{
    const button=p.locator(selector);
    await button.scrollIntoViewIfNeeded();
    await p.locator(selector+'[aria-busy="false"]').waitFor();
    if(await button.getAttribute('aria-pressed')!==String(value))await button.click();
    await p.locator(selector+'[aria-pressed="'+value+'"][aria-busy="false"]').waitFor();
  };
  const postButton='.tm-place-story .tm-save-action',placeButton='.tm-story-place button[data-save-kind=place]';
  await toggle(postButton,true);await toggle(placeButton,true);
  await p.reload();await p.locator(postButton).scrollIntoViewIfNeeded();await p.locator(postButton+'[aria-pressed="true"]').waitFor();
  assert(await saved(reader,'post',story.id) && await saved(reader,'place','ha-long'));
  assert(!await saved(writer,'post',story.id));
  await toggle(placeButton,false);
  assert(!await saved(reader,'place','ha-long') && await saved(reader,'post',story.id));
  ok('separate saves after reload and actor change');
  await p.goto('/explore/read?post='+multi);
  await p.locator('.tm-story-stops a').last().waitFor();
  assert.equal(await p.locator('.tm-story-stops a').count(),2);
  await p.locator('.tm-story-stops a').last().click();
  assert.equal(new URL(p.url()).pathname,'/places/ga-da-lat');console.log(p.url());
  await p.locator('.tm-place-story').waitFor();
  await p.goBack();await p.locator('.tm-story-stops').waitFor();
  ok('two places, explicit second stop, browser Back');
  await p.goto('/places/ha-long');await p.locator('.tm-place-review').first().waitFor();
  await p.locator('#reviews').scrollIntoViewIfNeeded();await shot('review');
  await p.locator('#questions .tm-reply-preview').filter({hasText:/Nhớ hỏi cả thời gian chèo/}).waitFor();
  await p.locator('#questions .tm-story-excerpt').first().click();
  await p.locator('.tm-place-story').waitFor();
  assert.equal(new URL(p.url()).searchParams.get('post'),question);
  await p.getByRole('link',{name:'Thảo luận',exact:true}).first().click();
  await p.getByText(/Nhớ hỏi cả thời gian chèo/).first().waitFor();await shot('replies');
  await p.keyboard.press('Escape');await p.locator('dialog').waitFor({state:'hidden'});
  ok('review, question and original reply');
  await p.goto('/places/ha-long');
  const mention=p.locator('#stories [data-feed-id="'+story.id+'"]');
  await mention.waitFor();await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await call(writer,post,{operationId:'VisitPolicyM6Change1',baseRevision:0,body:'[Thử nghiệm] Trên boong tàu',visibility:'private'},'PATCH');
  assert.equal((await call(writer,post+'?reader=1')).sharedVisit,'ha-long');
  await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await mention.waitFor({state:'detached'});
  ok('list rechecked when returning to focused window');
  await denied(post+'?reader=1&placeId=ha-long');
  await denied(post+'/media/'+story.mediaIds[0]);
  assert(!(await call(reader,listing+'&query=boong')).items.some(item=>item.id===story.id));
  assert.equal(await saved(reader,'post',story.id),false);
  ok('visit consent, audience narrowed, author only');
  await call(writer,post,{operationId:'VisitPolicyM6Change2',baseRevision:1,body:'[Thử nghiệm] Trên boong tàu',visibility:'public',confirmWiderAudience:true},'PATCH');
  assert.equal((await call(reader,post+'?reader=1')).sharedVisit,undefined);
  ok('wider audience does not inherit visit declaration');
  await call(writer,post,undefined,'DELETE');
  await denied(post+'?reader=1&placeId=ha-long');
  await denied(post+'/media/'+story.mediaIds[0]);
  assert(!(await call(reader,listing+'&query=boong')).items.some(item=>item.id===story.id));
  assert.equal(await saved(reader,'post',story.id),false);
  await p.goto(article);
  await p.locator('.tm-story-wait').waitFor();await wait(440);
  assert.equal(await p.locator('.tm-place-story').count(),0);
  ok('withdrawn post, media, search and Saved');
  await shot('withdrawn');
  await p.goto('/places/ha-long');
  await p.locator('#questions .tm-button').click();
  const purpose=p.locator('.tm-post-purpose select');
  await purpose.waitFor();assert.equal(await purpose.inputValue(),'question');
  assert.equal(await p.locator('.tm-visit-consent').count(),0);
  const input=p.locator('textarea[aria-labelledby=tm-post-composer-body]');
  const questionText='[QA] Nếu tàu đổi giờ, mình hẹn bạn ở đâu?';
  await input.fill(questionText);
  const pin=p.locator('[data-post-pin]');
  await pin.waitFor();
  await p.getByRole('button',{name:'Lưu nháp',exact:true}).first().click();
  await input.waitFor({state:'hidden'});
  await p.goto('/places/hoi-an');
  await p.locator('#questions .tm-button').click();
  await p.getByRole('link',{name:'Mở bản nháp'}).click();
  await input.waitFor();
  assert.equal(await input.inputValue(),questionText);
  assert.equal(await purpose.inputValue(),'question');
  await pin.waitFor();
  await p.getByRole('button',{name:'Xem trước',exact:true}).first().click();
  await p.locator('.tm-draft-preview').getByText('Hỏi đáp',{exact:true}).waitFor();
  await shot('question-draft');
  const sent=p.waitForResponse(r=>r.request().method()==='POST' && new URL(r.url()).pathname==='/v1/community');
  await p.getByRole('button',{name:'Đăng bài',exact:true}).first().click();
  const result=await sent;assert.equal(result.status(),200);
  const row=await call(reader,'/v1/posts/'+(await result.json()).id);
  assert.equal(row.body,questionText);assert.deepEqual(row.placeIds,['ha-long']);
  assert.equal(row.purpose,'question');assert.equal(row.sharedVisit,undefined);
  ok('saved question draft survives another place, keeps original pin and purpose on publication');
  await shot('published-question');
}
