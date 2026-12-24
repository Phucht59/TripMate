import assert from 'node:assert/strict';
import {pilot,call} from './m6-pilot.mjs';

export async function check(context){
  const {p,wait,report,shot}=context;
  const {reader,writer,story}=await pilot(context);
  const photo=story.mediaIds[2],path='/places/ha-long?post='+story.id;
  await p.setViewportSize({width:390,height:844});
  await p.goto('/explore');
  const input=p.locator('.tm-explore-search input');
  await input.fill('Hạ Long');await p.locator('.tm-understood').waitFor();
  const card=p.locator('.tm-moment[data-feed-id="'+story.id+'"]');
  const link=card.locator('a').first();
  await link.waitFor();await wait(420);
  await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const top=(await link.boundingBox()).y;
  await link.click();
  const article=p.locator('.tm-place-story');
  await article.locator('figure button').last().click();
  await article.locator('figure button[aria-pressed=true]').filter({hasText:'3'}).waitFor();
  assert.equal(new URL(p.url()).searchParams.get('photo'),photo);
  await article.getByRole('link',{name:'Thảo luận',exact:true}).click();
  await p.waitForURL('**/posts/'+story.id+'*');
  await p.goBack();
  await article.locator('figure button[aria-pressed=true]').filter({hasText:'3'}).waitFor();
  await p.goBack();await link.waitFor();
  await p.waitForFunction(()=>document.activeElement?.closest('.tm-moment')?.dataset.feedId===document.querySelector('.tm-moment a:focus')?.closest('.tm-moment')?.dataset.feedId && document.activeElement?.matches('.tm-moment a'),undefined,{timeout:4800});
  await wait(420);
  report.return={before:top,after:(await link.boundingBox()).y,query:await input.inputValue(),
    third:(await link.getAttribute('href')).includes('photo='+photo),focus:await link.evaluate(el=>document.activeElement===el)};
  console.log(report.return);
  await shot('restored');
  assert.equal(report.return.query,'Hạ Long');assert(report.return.third && report.return.focus);
  assert(Math.abs(top-report.return.after)<65);
  await p.goto(path+'&photo=missing');
  const fallback=p.locator('.tm-story-wait');
  await fallback.getByRole('link',{name:'Thử mở bài viết không chọn ảnh'}).click();
  await article.waitFor();assert.equal(new URL(p.url()).searchParams.has('photo'),false);
  await call(writer,'/v1/posts/'+story.id,undefined,'DELETE');
  await p.goto(path+'&photo='+photo);
  await fallback.getByRole('link',{name:'Thử mở bài viết không chọn ảnh'}).click();
  await fallback.getByText('Không thể mở bài viết này.').waitFor();
  assert.equal(await article.count(),0);
  await call(reader,'/v1/posts/'+story.id,undefined,'GET',404);
  await fallback.locator('a[href="/places/ha-long"]').click();await p.locator('.tm-place-intro').waitFor();
  report.authorizedAgain=true;
  for(const param of ['note=removed','chapter=unknown']){
    await p.goto('/places/da-lat?'+param);
    const notice=p.locator('.tm-missing-chapter');
    await notice.waitFor();await shot(param.split('=')[0]);
    assert.equal(await p.locator('article[data-match=true]').count(),0);
    await notice.locator('a').click();await p.waitForURL('**/places/da-lat');
    await notice.waitFor({state:'hidden'});
  }
  assert(report.screens.every(s=>s.overflow===0));report.missing=true;
}
