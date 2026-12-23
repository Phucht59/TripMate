import {chromium,webkit,firefox} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';

export async function checkDiscussion({baseURL,f,out}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const runs=[],errors=[];
  const axe=await readFile('.local/polish/node_modules/axe-core/axe.min.js','utf8');
  const manual='Cổng phía đông gần bến thuyền bên sông Hoài';
  let path;
  try{
    for(const [engine,driver,options] of [['edge',chromium,{channel:'msedge'}],['webkit',webkit,{}],['firefox',firefox,{}],['chrome',chromium,{channel:'chrome'}]]){
      const browser=await driver.launch({headless:true,...options});
      const page=await browser.newPage({baseURL,ignoreHTTPSErrors:true,serviceWorkers:'block',locale:'vi-VN'});
      page.setDefaultTimeout(9000);
      try{
        await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
        page.on('pageerror',e=>errors.push([engine,e.name]));
        await page.goto('/trips');
        await page.locator('[name=email]').fill(f.accounts[0]);
        await page.locator('[name=password]').fill(f.password);
        await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
        await page.waitForURL('**/trips');
        if(!path){
          const auth=page.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
          await page.reload();
          const headers={authorization:(await auth).headers().authorization};
          await page.goto('/community');
          const source=await page.locator('.tm-feed-entry a.tm-post-action-icon').first().getAttribute('href');
          path=new URL(source,baseURL).pathname;
          assert.match(path,/^\/posts\/[A-Za-z0-9_-]+$/);
          const res=await page.request.post('/v1'+path+'/comments',{headers,data:{
            operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),
            placeIds:['da-lat'],placeNames:[manual],body:'Mình gặp nhau tại cổng nhé.',
          }});
          assert.equal(res.status(),200);
        }
        const dialog=page.locator('.tm-dialog-post-detail[open]');
        const field=dialog.locator('.tm-discussion-compose textarea');
        const sheet=page.locator('.tm-schedule-sheet[open]');
        const key=k=>page.keyboard.press(k);
        const actions=dialog.locator('.tm-post-stop button,.tm-reply-meeting button[aria-haspopup=dialog],.tm-reply-venue button[aria-haspopup=dialog],.tm-discussion-picker summary');
        for(const lang of ['vi','en']){
          await page.evaluate(l=>localStorage.setItem('tripmate.language',l),lang);
          await page.goto(path);
          await page.locator('html[lang='+lang+']').waitFor({state:'attached'});
          const plan=lang==='vi'?'Thêm vào lịch':'Add to plan';
          const lake='Hồ Xuân Hương';
          const planAt=name=>dialog.getByRole('button',{name:plan+' · '+name,exact:true});
          const add=planAt(manual),venue=planAt(lake);
          await add.waitFor();
          await venue.waitFor();
          await page.evaluate(()=>document.fonts.ready);
          if(engine==='edge')await page.addScriptTag({content:axe});
          for(const [width,height] of [[1440,900],[1280,800],[768,980],[390,844],[350,700]]){
            const theme=lang==='vi'?'dark':'light';
            await page.setViewportSize({width,height});
            await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
            await page.waitForTimeout(220);
            const row={engine,lang,width,height,theme};
            runs.push(row);
            row.actions=await actions.evaluateAll(nodes=>nodes.map(n=>{
              const visible=n.innerText.trim(),name=n.getAttribute('aria-label')??visible;
              return {name,visible,description:n.getAttribute('aria-description'),match:!!name&&name.startsWith(visible),
                width:n.offsetWidth,height:n.offsetHeight,overflow:Math.max(0,n.scrollWidth-n.clientWidth)};
            }));
            await field.fill('Giữ chỗ cho mình nhé.');
            await key('ArrowLeft');
            row.rings=await actions.evaluateAll(nodes=>nodes.map(n=>{
              n.focus({preventScroll:true});
              const css=getComputedStyle(n),box=n.getBoundingClientRect();
              let left=0,right=innerWidth;
              for(let p=n.parentElement;p;p=p.parentElement){
                if(getComputedStyle(p).overflowX==='visible')continue;
                const x=p.getBoundingClientRect().left+p.clientLeft;
                left=Math.max(left,x);
                right=Math.min(right,x+p.clientWidth);
              }
              return {focused:n===document.activeElement,style:css.outlineStyle,
                room:Math.round((Math.min(box.left-left,right-box.right)-parseFloat(css.outlineWidth)-parseFloat(css.outlineOffset))*10)/10};
            }));
            const target=width===1280||width===390?venue:add;
            await target.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
            await target.focus();
            const offset=()=>dialog.locator('.tm-discussion-scroll').evaluate(n=>n.scrollTop);
            const initial=await offset();
            if(engine==='edge'){
              await page.screenshot({path:out+lang+'-'+width+'.png'});
              row.scan=await page.evaluate(async()=>{
                const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
                return {version:result.testEngine.version,incomplete:result.incomplete.map(i=>[i.id,i.nodes.length]),
                  violations:result.violations.map(i=>[i.id,i.nodes.map(n=>n.target.join(' ').replace(/[a-f0-9]{15,}/gi,'<id>'))])};
              });
            }
            await key('Enter');
            await sheet.waitFor();
            assert((await sheet.innerText()).includes(target===venue?lake:manual));
            row.inside=await sheet.evaluate(n=>n.contains(document.activeElement));
            await key('Escape');
            await sheet.waitFor({state:'detached'});
            await page.waitForTimeout(80);
            assert(await target.evaluate(n=>n===document.activeElement));
            if(width===350){
              row.invites=[];
              for(const place of [manual,lake]){
                const invite=dialog.getByRole('button',{name:lang==='vi'?'Rủ nhóm':'Invite group',exact:true})
                  .and(dialog.locator('[aria-description="'+place+'"]'));
                await invite.focus();
                await key('Enter');
                const group=page.locator('dialog[open] .tm-source-line strong');
                await group.waitFor();
                assert.equal(await group.innerText(),place);
                await key('Escape');
                await group.waitFor({state:'detached'});
                assert(await invite.evaluate(n=>n===document.activeElement));
                row.invites.push(place);
              }
              await target.focus();
            }
            row.returned=await target.evaluate(n=>n===document.activeElement);
            row.draft=await field.inputValue()==='Giữ chỗ cho mình nhé.';
            row.delta=Math.round((await offset())-initial);
            row.overflow=await dialog.evaluate(n=>Math.max(n.scrollWidth-n.clientWidth,document.documentElement.scrollWidth-innerWidth));
            console.log(engine,lang,width,row.actions.length,row.inside,row.returned,row.draft,row.delta,row.overflow);
            await field.fill('');
          }
        }
      }catch(e){
        console.error(engine,e.message.slice(0,250),e.stack?.split('\n').find(s=>s.includes('check-m5-discussion'))?.split(':').slice(-2).join(':'));
        await page.screenshot({path:out+engine+'-failure.png'}).catch(()=>{});
        throw e;
      }finally{await browser.close()}
    }
  }finally{await writeFile(out+'result.json',JSON.stringify({runs,errors},null,2)+'\n')}
  assert.deepEqual(errors,[]);
  assert.equal(runs.length,40);
  for(const r of runs){
    assert(r.inside&&r.draft&&r.returned&&!r.overflow&&Math.abs(r.delta)<=1,JSON.stringify(r));
    assert.equal(r.actions.length,6);
    assert.deepEqual(r.actions.filter(a=>a.description).map(a=>a.description),['Hồ Xuân Hương',manual]);
    assert(r.actions.every(a=>a.match&&a.height>=44&&a.width>=44&&a.overflow<=1),JSON.stringify(r));
    assert(r.rings.every(a=>a.focused&&a.style!=='none'&&a.room>=-1),JSON.stringify(r));
    if(r.scan){
      assert.deepEqual(r.scan.violations,[]);
      assert.deepEqual(r.scan.incomplete,[]);
    }
  }
}
