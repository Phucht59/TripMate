import assert from 'node:assert/strict';
import {call,makePhotoPost} from '../m6-pilot.mjs';
import {key} from './trip-fixture.mjs';

export async function checkRelease({browser,baseURL,f,record,shot,login}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(new URL(process.env.TRIPMATE_MEDIA_SUPABASE_URL).hostname,'127.0.0.1');
  const writers=[],failed=[];
  try{
    for(const n of [4,5,6]){
      const author=await login(n);
      writers.push({author});
      writers.at(-1).post=await makePhotoPost(author,{body:'Ra vịnh ngắm bình minh · '+key().slice(0,6),
        visibility:'public',placeIds:['ha-long'],files:[['ha-long','Vịnh · lumoplank · CC0']]});
    }
    for(const width of [320,390,1024,1440]){
      const phone=width<768;
      const context=await browser.newContext({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',
        viewport:{width,height:width===320?700:phone?844:900},isMobile:phone,hasTouch:phone,colorScheme:phone?'dark':'light',serviceWorkers:'block'});
      await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
      const p=await context.newPage();
      p.setDefaultTimeout(8000);
      const tap=async el=>phone?el.tap():el.click();
      const wait=()=>p.waitForTimeout(400);
      const fit=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
      const button=name=>p.getByRole('button',{name,exact:true}).first();
      const run=async(id,fn)=>{
        try{const data=await fn();assert(await fit(),'horizontal overflow');await record({id,width,status:'PASS',...data});}
        catch(e){
          failed.push([width,id]);
          console.error(id,width,e.message.slice(0,260));
          await shot(p,'p0-failure-'+id+'-'+width);
          await record({id,width,status:'FAIL',reason:e.name});
        }
      };
      try{
        await p.goto('/trips');
        await p.locator('[name=email]').fill(f.accounts[0]);
        await p.locator('[name=password]').fill(f.password);
        await tap(button('Đăng nhập'));
        await p.locator('.tm-trip-hub-card').first().waitFor();
        await run('tabs',async()=>{
          await p.goto('/profile?view=photos');
          const tabs=p.locator('.tm-profile-tabs');
          await tabs.waitFor();await wait();
          const positions=[(await tabs.boundingBox()).y];
          for(const name of ['Cẩm nang','Bài chữ','Ảnh']){
            const target=tabs.locator('[aria-label="'+name+'"]');
            await tap(target);
            await wait();
            assert.equal(await target.getAttribute('aria-pressed'),'true');
            positions.push((await tabs.boundingBox()).y);
          }
          await shot(p,'p0-profile-'+width);
          const shift=Math.max(...positions)-Math.min(...positions);
          assert(shift<=2,JSON.stringify(positions));
          return {positions,shift};
        });
        await run('photo',async()=>{
          await p.goto('/community');
          const images=p.locator('.tm-feed .tm-post .tm-photo-story a[data-slide-id]');
          await images.nth(2).waitFor({state:'attached'});
          await tap(images.nth(1));
          const viewer=p.locator('.tm-dialog-post-detail[open]');
          await viewer.waitFor();
          if(!(await viewer.locator('.tm-view-author').isVisible()) && await viewer.locator('.tm-view-toggle').isVisible())
            await tap(viewer.locator('.tm-view-toggle'));
          await viewer.locator('.tm-view-author').waitFor();
          await wait();
          await shot(p,'p0-viewer-'+width);
          const buttons=viewer.locator('[data-neighbor]:visible');
          const geometry=await buttons.evaluateAll(nodes=>nodes.map(button=>{
            const r=button.getBoundingClientRect();
            const author=button.closest('dialog').querySelector('.tm-view-author').getBoundingClientRect();
            return {direction:button.dataset.neighbor,w:r.width,h:r.height,hit:button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
              overlap:r.top<author.bottom && r.bottom>author.top && r.left<author.right && r.right>author.left};
          }));
          assert(geometry.length===2 && geometry.every(i=>i.hit && !i.overlap && i.w>=43.5 && i.h>=43.5),JSON.stringify(geometry));
          const prior=p.url();
          await tap(buttons.first());await wait();assert.notEqual(p.url(),prior);
          return {geometry};
        });
        await run('help',async()=>{
          await p.goto('/places/vn-thuy-ta');
          await p.locator('.tm-place-tasks').first().waitFor();
          await tap(button('Cần giúp?'));
          const modal=p.getByRole('dialog',{name:'Cần giúp?',exact:true});
          await modal.getByText('Xem giờ mở cửa ở đâu?',{exact:true}).waitFor();
          const label=await modal.innerText();
          assert.doesNotMatch(label,/sổ quỹ|sổ riêng|quản lý quỹ|chia tiền|vai trò/i);
          await shot(p,'p0-help-'+width);
          return {venue:true};
        });
        await run('unknown',async()=>{
          await p.goto('/explore');
          const search=p.locator('.tm-explore-search input').first();
          await p.locator('.tm-moment').first().waitFor();
          await search.fill('cà phê gần Khách sạn ABCXYZ Đà Lạt');
          const retry=p.locator('.tm-anchor-retry');
          await retry.waitFor();
          assert.match(await retry.innerText(),/ABCXYZ/);
          await shot(p,'p0-unknown-'+width);
          await tap(retry.locator('button'));
          assert.match(await search.inputValue(),/cà phê.*Đà Lạt/i);
          await p.locator('[data-result="place-vn-ca-phe-tung"]').first().waitFor();
          return {retry:await search.inputValue()};
        });
      }finally{await context.close()}
    }
  }finally{
    for(const {author,post} of writers){
      if(post)await call(author,'/v1/posts/'+post.id,undefined,'DELETE');
      await author.tab.context().close();
    }
  }
  assert.deepEqual(failed,[]);
}