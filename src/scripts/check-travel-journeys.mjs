import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';

const fixture=JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE,'utf8'));
const dir=process.argv[2]||'.local/refine/journeys';
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert(fixture.accounts[0].endsWith('@tripmate.example.test'));
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge'});
const p=await browser.newPage({baseURL:'http://127.0.0.1:4173',viewport:{width:1440,height:900},reducedMotion:'reduce'});
p.setDefaultTimeout(12000);
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('response',r=>{
 const path=new URL(r.url()).pathname;
 if(path.startsWith('/v1/')&&r.request().method()!=='GET')console.log(r.request().method(),path,r.status());
});
const button=name=>p.getByRole('button',{name,exact:true});
const shot=async name=>{
 await p.evaluate(()=>document.fonts.ready);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(name,new URL(p.url()).pathname,p.viewportSize());
 await p.screenshot({path:dir+'/'+name+'.png'});
};
const mobile=()=>p.setViewportSize({width:390,height:844});
const desktop=()=>p.setViewportSize({width:1440,height:900});
const run=process.argv[3]||'ABCDE';
try{
 await p.goto('/auth');
 await p.getByLabel('Email',{exact:true}).fill(fixture.accounts[0]);
 await p.getByLabel('Mật khẩu').fill(fixture.password);
 await button('Đăng nhập').click();
 await p.locator('.tm-shell').waitFor();
 if(run.includes('P')){
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8080');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099');
  await mobile();
  await p.goto('/places/hoi-an');
  await button('Đánh giá').click();
  for(const [stars,text,label] of [[4,'Đi bộ dọc sông Hoài vào buổi sáng.','Gửi đánh giá'],[5,'Mình đi bộ dọc sông Hoài từ 7 giờ, khoảng 45 phút.','Cập nhật đánh giá']]){
   await p.locator('.tm-rating input[value="'+stars+'"]').check();
   await p.locator('textarea[name=text]').fill(text);
   const [response]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/places/hoi-an/review')&&r.request().method()==='PUT'),button(label).click()]);
   assert.equal(response.status(),200);
   await p.locator('.tm-place-review').getByText(text,{exact:true}).waitFor();
   await p.reload();
   await p.locator('.tm-place-insight').getByText(text,{exact:true}).waitFor();
   await shot('P-place-'+stars);
   await button('Đọc đánh giá').click();
   await button('Cập nhật đánh giá').waitFor();
   assert.equal(await p.locator('.tm-place-review').count(),1);
   assert.equal(await p.locator('textarea[name=text]').inputValue(),text);
   assert(await p.locator('.tm-rating input[value="'+stars+'"]').isChecked());
  }
  await p.locator('.tm-review-editor').evaluate(el=>el.scrollIntoView({block:'center'}));
  await shot('P-review');
 }
 if(run.includes('C')||run.includes('D')){
  await p.goto('/trips/'+fixture.tripId+'/planner');
  await p.locator('.tm-plan-timeline').waitFor();
  if(run.includes('C')){
   await p.locator('.tm-desktop-nav a[href="/today"]').click();
   await p.locator('[data-today-backdrop]').waitFor();
   await mobile();
   await shot('C-next');
   await button('Đã ghé').click();
   await p.getByText('Thêm ảnh kỷ niệm',{exact:true}).click();
   await p.locator('.tm-memory-card').first().waitFor();
   await shot('C-memory');
  }else await p.locator('a[href$="/memories"]').first().click();
  if(run.includes('D')){
   await button('Biến thành cẩm nang').click();
   await p.locator('.tm-publish-allowlist').waitFor();
   assert(await p.locator('.tm-publish-preview-intro').count());
   await shot('D-preview');
   await desktop();
   await p.locator('textarea[name=summary]').waitFor();
   await p.locator('textarea[name=summary]').fill('Đi dạo bên hồ và ghé những điểm dọc đường.');
   await p.locator('textarea[name=tips]').fill('Dành thêm thời gian để đi bộ.');
   await p.locator('select[name=visibility]').selectOption('public');
   await button('Xem trước').click();
   await p.locator('.tm-guide-story').getByText('Dành thêm thời gian để đi bộ.').waitFor();
   await button('Đăng công khai').click();
   await p.waitForURL('**/guides/*');
   await button('Tạo chuyến riêng').waitFor();
   await shot('D-guide');
  }
 }
 if(run.includes('E')){
  await desktop();
  await p.goto('/community');
  const post=p.locator('.tm-feed .tm-post').filter({hasText:'@demo-companion'}).first();
  await post.getByLabel('Thảo luận',{exact:true}).click();
  const discussion=p.locator('.tm-detail-discussion');
  const follow=discussion.locator('.tm-post-follow');
  await follow.waitFor();
  if(await follow.innerText()==='Đang theo dõi'){
   await follow.click();
   await discussion.getByText('Theo dõi',{exact:true}).waitFor();
  }
  await follow.click();
  await discussion.getByText('Đang theo dõi',{exact:true}).waitFor();
  await mobile();
  const comment='Bạn thử ghé bờ sông Hoài vào buổi tối nhé!';
  await p.locator('.tm-discussion-compose textarea').fill(comment);
  const sent=p.waitForResponse(r=>r.url().endsWith('/comments')&&r.request().method()==='POST');
  await button('Gửi bình luận').click();
  assert((await sent).ok());
  await p.locator('.tm-detail-thread-list').getByText(comment).waitFor();
  const save=discussion.locator('.tm-post-actions button[aria-pressed]');
  if(await save.getAttribute('aria-pressed')==='true'){
   await save.click(); await discussion.getByLabel('Lưu bài viết').waitFor();
  }
  await save.click();
  await discussion.getByLabel('Bỏ lưu').waitFor();
  await shot('E-discuss');
 }
 if(run.includes('A')){
  await mobile();
  await p.goto('/community');
  await p.locator('.tm-feed a[href="/places/hoi-an"]').first().click();
  const save=p.locator('.tm-place-intro button[aria-pressed]:enabled');
  await save.waitFor();
  if(await save.getAttribute('aria-pressed')==='true'){
   await save.click();await button('Lưu địa điểm').waitFor();
  }
  const added=p.waitForResponse(r=>r.url().endsWith('/saved/place/hoi-an')&&r.request().method()==='PUT');
  await button('Lưu địa điểm').click();
  assert((await added).ok());
  await p.locator('.tm-place-intro button[aria-pressed=true]:enabled').waitFor();
  await shot('A-saved');
  await p.locator('.tm-mobile-bottom a[href="/saved"]').click();
  const item=p.locator('.tm-library-item:has(a[href="/places/hoi-an"])');
  await item.locator('summary').click();
  const move=item.getByText('Chuyển vào Đi cùng bạn bè',{exact:true});
  await move.waitFor();
  if(await move.isEnabled()){
   const reply=p.waitForResponse(r=>r.url().endsWith('/saved/place/hoi-an')&&r.request().method()==='PUT');
   await move.click();assert((await reply).ok());
  }else await p.keyboard.press('Escape');
  await p.locator('a[href="/saved/'+fixture.collectionId+'"]').click();
  await item.waitFor();
  await button('Chọn nhiều').click();
  await p.locator('.tm-saved-check').filter({hasText:'Hội An'}).first().click();
  await desktop();
  await button('Thêm vào chuyến đi').click();
  await p.locator('input[name=title]').fill('Một ngày ở Hội An');
  await p.locator('input[name=destination]').fill('Hội An');
  await p.locator('form button.tm-primary').last().click();
  await p.waitForURL('**/planner');
  await p.locator('.tm-planner-columns').waitFor();
  await p.locator('.tm-plan-row').filter({hasText:'Phố cổ Hội An'}).first().waitFor();
  await p.waitForLoadState('networkidle');
  await shot('A-planner');
 }
 if(run.includes('B')){
  await desktop();
  await p.goto('/explore');
  await p.locator('.tm-guide-featured .tm-photo-action').click();
  await button('Tạo chuyến riêng').click();
  await mobile();
  await shot('B-fork');
  await p.locator('dialog').getByRole('button',{name:'Tạo chuyến riêng',exact:true}).click();
  await p.waitForURL('**/planner');
  assert(!p.url().includes(fixture.tripId));
  await p.locator('.tm-plan-timeline').waitFor();
  await shot('B-planner');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',run);
}catch(e){
 console.log(await p.locator('[role=alert]').allTextContents());
 await p.screenshot({path:dir+'/failure.png'});throw e;
}finally{await browser.close()}
