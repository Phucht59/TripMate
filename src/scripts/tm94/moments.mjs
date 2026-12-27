import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call,makePhotoPost} from '../m6-pilot.mjs';
import {ownerOf} from './trip-fixture.mjs';
export async function run({p,login,record,shot,wait,dir}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.ok(usesFirebaseEmulators());
  const {db}=getFirebaseAdmin(),owner=await ownerOf(p),other=await login(1);
  const handle=(await call(owner,'/v1/account')).profile.handle;
  const base='/v1/profiles/'+handle,display=base+'/display';
  const first=await call(owner,display);
  const photo=await makePhotoPost(owner,{body:'Trên vịnh',files:[['m6-boat','Cửa Vạn · David Stanley · CC BY 4.0'],['m6-rock','Đảo · Radek Kucharski · CC BY 2.0']],placeIds:['ha-long'],sharedVisit:'ha-long'});
  const second=await makePhotoPost(owner,{body:'Nắng trên vịnh',files:[['ha-long','Vịnh · lumoplank · CC0']],placeIds:['vn-bao-tang-quang-ninh'],sharedVisit:'vn-bao-tang-quang-ninh'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9600);
  const button=name=>p.getByRole('button',{name,exact:true}).last();
  const file='apps/web/public/assets/catalog/da-lat.webp';
  try{
    const sorted=await call(owner,'/v1/account/display',{grid:[photo.id],version:first.version},'PUT');
    assert.deepEqual((await call(other,display)).grid,[photo.id]);
    await call(owner,'/v1/account/display',{grid:[],version:first.version},'PUT',409);
    await call(other,base+'/follow',{enabled:true},'PUT');
    const contacts=await call(owner,'/v1/account/relationships/followers');
    assert.ok(contacts.items.some(i=>i.handle==='demo-companion'));
    assert.ok((await call(other,'/v1/account/relationships/following')).items.some(i=>i.handle===handle));
    await record({grid:sorted.grid.length,contacts:contacts.items.length});
    await p.setViewportSize({width:390,height:844});await p.goto('/profile');
    await p.locator('.tm-profile-moments').waitFor();
    for(const [width,action] of [[390,'Tạo bộ nổi bật'],[1440,'Kho riêng']]){
      await p.setViewportSize({width,height:width===390?844:900});
      if(action==='Kho riêng')await p.locator('.tm-passport-nav summary').click();
      await button(action).click();
      const empty=p.locator('.tm-moment-library[open]');
      const create=empty.getByRole('button',{name:'Tạo tin',exact:true});
      await create.waitFor();
      assert.equal(await empty.locator('input').count(),0);
      await shot(p,'first-story-'+width);
      await create.click();
      await p.locator('.tm-story-compose[open] input[type=file]').waitFor({state:'attached'});
      await empty.waitFor({state:'detached'});
      await p.keyboard.press('Escape');
      await p.locator('dialog[open]').waitFor({state:'hidden'});
      assert.equal(new URL(p.url()).pathname,'/profile');
    }
    await p.setViewportSize({width:390,height:844});
    await button('Sắp xếp lưới ảnh').click();
    await p.locator('.tm-grid-start').getByRole('button',{name:'Ảnh',exact:true}).click();
    await button('Ảnh 2').click();
    await p.locator('.tm-studio-choices button').filter({hasNot:p.locator('svg')}).first().waitFor();
    await p.getByRole('button',{name:/Nắng trên vịnh/}).click();
    await button('Đưa lên').click();
    await button('Lưu thứ tự').click();
    await p.locator('dialog[open]').waitFor({state:'hidden'});
    const allPhotos=await call(other,display);
    assert.equal(allPhotos.defaultView,'photos');
    assert.deepEqual(allPhotos.grid,[second.id,photo.id]);
    assert.equal(allPhotos.covers.find(item=>item.postId===photo.id).index,1);
    await button('Check-in đã chia sẻ').click();
    await p.locator('.tm-studio-place').waitFor();
    const places=p.locator('.tm-studio-places button'),tiles=p.locator('.tm-visit-gallery .tm-profile-story');
    await places.filter({hasText:'Bảo tàng Quảng Ninh'}).click();assert.equal(await tiles.count(),1);
    await places.filter({hasText:'Hạ Long'}).click();assert.equal(await tiles.count(),2);
    for(const width of [1440,390]){
      await p.setViewportSize({width,height:width===390?844:900});
      await p.locator('.tm-visit-summary').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await wait(480);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await shot(p,'checkin-'+width);
    }
    await shot(p,'checkin');await tiles.nth(1).click();
    await p.waitForURL(url=>url.pathname==='/posts/'+photo.id);
    assert.equal(await p.evaluate(()=>history.state.usr.photoId),photo.mediaIds[1]);
    await p.goBack();await p.locator('.tm-studio-place').waitFor();
    await record({checkinPlaces:2,albumCovers:2,secondPhoto:true});
    await p.locator('.tm-profile-tabs [aria-label="Ảnh"]').click();
    await p.locator('.tm-passport-nav summary').click();
    await button('Xem như khách').click();
    await button('Đóng xem trước').waitFor();
    assert.equal(await p.locator('.tm-self-tools,.tm-moment-list,.tm-private-title').count(),0);
    await button('Đóng xem trước').click();
    await button('Đổi ảnh đại diện').click();
    await p.locator('dialog[open] input[type=file]').setInputFiles(file);
    await button('Lưu ảnh đại diện').click();
    await p.locator('dialog[open]').waitFor({state:'hidden'});
    assert.ok((await call(other,display)).avatar);
    await button('Tạo tin').click();
    const modal=p.locator('.tm-story-compose[open]');
    await modal.locator('input[type=file]').setInputFiles(file);
    await modal.locator('input[maxlength="200"]').fill('Sớm ở Đà Lạt');
    const sent=p.waitForResponse(r=>r.url().endsWith('/v1/stories') && r.request().method()==='POST');
    await modal.locator('button[type=submit]').click();
    const id=(await (await sent).json()).id;
    await modal.waitFor({state:'hidden'});await wait(540);
    const story='/v1/stories/'+id,visible=async(viewer,view)=> (await call(viewer,base+'/moments?view='+view)).items.some(i=>i.id===id);
    const status=async who=>(await who.tab.request.get(story+'/photo',{headers:who.headers})).status();
    assert.ok(await visible(other,'live'));assert.equal(await status(other),200);
    await call(other,base+'/moments?view=archive',undefined,'GET',404);
    const ref=db.doc('beta2Stories/'+id);
    await ref.update({createdAt:Date.now()-86500000,expiresAt:Date.now()-100000});
    assert.ok(!await visible(other,'live'));assert.ok(await visible(owner,'archive'));
    assert.equal(await status(other),404);assert.equal(await status(owner),200);
    await call(other,story+'/highlight',{title:'Hồ'},'PUT',404);
    await p.reload();await p.locator('.tm-passport-nav summary').click();await button('Kho riêng').click();
    await p.locator('.tm-moment-thumb img').first().waitFor();
    await shot(p,'archive');await button('Ghim tin nổi bật').click();
    await p.locator('dialog[open] input[maxlength="32"]').fill('Đà Lạt');
    await button('Ghim lên hồ sơ').click();
    await button('Sửa tin nổi bật').waitFor();await p.keyboard.press('Escape');
    await p.locator('.tm-moment-library').waitFor({state:'hidden'});
    assert.ok(await visible(other,'highlights'));assert.equal(await status(other),200);
    await p.locator('.tm-moment-chip strong').first().waitFor();await wait(270);
    await shot(p,'profile');await p.locator('.tm-moment-chip strong').first().click();
    await p.locator('.tm-story-frame img').evaluate(el=>el.decode());await wait(420);
    const frame=await p.locator('.tm-story-viewer .tm-story-frame').boundingBox();
    assert.ok(frame.height>frame.width*1.7 && frame.y>=0 && frame.y+frame.height<=845);
    // Fast-forwarding animations also advances the story meter and closes the viewer.
    await p.screenshot({path:dir+'/highlight.png',animations:'allow'});
    assert.ok(await p.locator('.tm-story-viewer[open]').isVisible());
    await p.keyboard.press('Escape');
    const highlightBatch={title:'Hồ trên cao',cover:id,items:[{id,previous:'Đà Lạt'}]};
    await call(other,'/v1/account/highlights',highlightBatch,'PUT',404);
    await call(owner,'/v1/account/highlights',{...highlightBatch,items:[{id,previous:null}]},'PUT',409);
    await button('Tạo bộ nổi bật').click();
    await p.locator('.tm-highlight-editor .tm-moment-thumb img').first().waitFor();
    await shot(p,'create-set');
    await p.keyboard.press('Escape');
    await p.locator('.tm-moment-chip strong').first().click();
    await button('Tùy chọn tin').click();await button('Sửa bộ nổi bật').click();
    await p.locator('.tm-highlight-editor input').fill('Hồ trên cao');
    await button('Lưu thay đổi').click();
    await p.locator('.tm-moment-chip strong').filter({hasText:'Hồ trên cao'}).first().waitFor();
    const pinned=(await call(other,base+'/moments?view=highlights')).items.find(row=>row.id===id);
    assert.equal(pinned.highlightCover,true);assert.equal(pinned.highlightOrder,0);

    for (const [width,height] of [[1440,900],[375,812],[320,650]]){
      await p.setViewportSize({width,height});await wait(400);
      await p.keyboard.press('Home');await wait(320);
      await shot(p,'owner-'+width);
      await button('Sắp xếp lưới ảnh').click();await wait(450);
      await shot(p,'arrange-'+width);await p.keyboard.press('Escape');await wait(300);
      await p.locator('.tm-passport-nav summary').click();await button('Kho riêng').click();await wait(500);await shot(p,'private-'+width);
      await p.keyboard.press('Escape');await wait(350);
      await p.locator('.tm-moment-chip strong').first().click();await p.locator('.tm-story-frame img').evaluate(el=>el.decode());
      await wait(440);await p.screenshot({path:dir+'/story-'+width+'.png',animations:'allow'});
      await record({width,story:await p.locator('.tm-story-frame').boundingBox(),controls:await p.locator('.tm-story-byline button').evaluateAll(els=>els.map(b=>[b.clientWidth,b.clientHeight]))});
      await p.keyboard.press('Escape');await wait(300)
    }
    const visitor=other.tab;
    await visitor.bringToFront();await visitor.setViewportSize({width:390,height:844});
    await visitor.goto('/u/'+handle);await visitor.locator('.tm-moment-chip strong').first().waitFor({timeout:12000});
    await visitor.locator('.tm-profile-tabs [aria-label="Ảnh"][aria-pressed=true]').waitFor();
    await wait(680);await shot(visitor,'visitor-390');
    assert.equal(await visitor.locator('.tm-profile-story[data-text-only=true]').count(),0);
    await visitor.locator('.tm-profile-tabs [aria-label="Bài chữ"]').click();
    // The profile header identifies the author once. Repeating the portrait
    // above each short note made the actual text harder to scan.
    await visitor.locator('.tm-studio-portrait img.tm-profile-avatar').waitFor();
    await visitor.locator('[data-content=text] .tm-profile-byline time').first().waitFor();
    assert.equal(await visitor.locator('[data-content=text] .tm-profile-byline .tm-avatar').count(),0);
    await wait(360);await shot(visitor,'text-390');
    const note=visitor.locator('[data-content=text] .tm-profile-story').first();
    assert.equal(await visitor.locator('.tm-profile-grid [data-text-only=false]').count(),0);
    await note.click();await visitor.locator('.tm-dialog-post-detail[open]').waitFor();
    await visitor.goBack();await note.waitFor();
    assert.equal(new URL(visitor.url()).searchParams.get('view'),'text');
    for(const width of [320,390,768,1440]){
      await visitor.setViewportSize({width,height:width>760?910:815});await wait(220);
      const metrics=await visitor.locator('.tm-profile-tabs').evaluate(el=>({
        overflow:el.scrollWidth-el.clientWidth,
        labels:[...el.querySelectorAll('button span')].map(label=>label.offsetWidth>0?label.innerText.trim():''),
        buttons:[...el.querySelectorAll('button')].map(b=>[b.offsetWidth,b.offsetHeight]),
        tabs:el.querySelectorAll('[aria-pressed=true]').length
      }));
      assert.ok(metrics.overflow<=1 && metrics.tabs===1 && metrics.buttons.every(([w,h])=>w>=44&&h>=44),JSON.stringify(metrics));
      assert.deepEqual(metrics.labels,['Ảnh','Bài chữ','Check-in','Cẩm nang']);
      await shot(visitor,'notes-'+width);await record({width,notes:metrics});
    }
    await visitor.setViewportSize({width:390,height:844});
    await visitor.locator('.tm-profile-tabs [aria-label="Ảnh"]').click();
    await wait(320);
    await visitor.setViewportSize({width:1440,height:900});await wait(520);await shot(visitor,'visitor-1440');
    await visitor.locator('.tm-moment-chip strong').first().click();await wait(760);await visitor.screenshot({path:dir+'/reply-1440.png',animations:'allow'});
    await visitor.keyboard.press('Escape');await wait(320);
    await visitor.goto('/community');await visitor.locator('.tm-feed .tm-post').first().waitFor({timeout:8000});await wait(550);
    await visitor.locator('.tm-feed .tm-post-heading a[href="/u/'+handle+'"] .tm-avatar img').first().waitFor();
    await record({authorPhoto:await visitor.locator('.tm-feed .tm-post-heading .tm-avatar img').count(),profileAvatar:await p.locator('img.tm-profile-avatar').count()});
    await shot(visitor,'after-avatar');
    await p.bringToFront();

    await button('Tạo tin').click();
    await modal.locator('input[type=file]').setInputFiles('apps/web/public/assets/catalog/ha-long.webp');
    await modal.locator('input[maxlength="200"]').fill('Chiều trên vịnh');
    const sent2=p.waitForResponse(r=>r.url().endsWith('/v1/stories') && r.request().method()==='POST');
    await modal.locator('button[type=submit]').click();
    const nextId=(await (await sent2).json()).id;
    await modal.waitFor({state:'hidden'});
    await p.locator('.tm-moment-chip strong').first().click();
    await button('Tùy chọn tin').click();await button('Sửa bộ nổi bật').click();
    await button('Chiều trên vịnh').click();
    await button('Đặt làm bìa').click();await button('Đưa lên').click();
    await wait(340);await shot(p,'edit-set');
    await button('Lưu thay đổi').click();await p.locator('.tm-highlight-editor').waitFor({state:'hidden'});
    const multi=(await call(other,base+'/moments?view=highlights')).items;
    assert.equal(multi.find(row=>row.id===nextId).highlightCover,true);
    assert.equal(multi.find(row=>row.id===nextId).highlightOrder,0);
    assert.equal(multi.find(row=>row.id===id).highlightOrder,1);
    await call(other,base+'/block',{enabled:true},'PUT');
    assert.deepEqual((await call(other,'/v1/portraits?names='+handle)).items,[]);
    await call(other,base+'/moments?view=highlights',undefined,'GET',404);
    await call(other,display,undefined,'GET',404);assert.equal(await status(other),404);
    await call(other,base+'/block',{enabled:false},'PUT');
    await call(owner,story+'/highlight',{title:null},'PUT');
    assert.ok(!await visible(other,'highlights'));assert.equal(await status(other),404);
    await call(owner,story,undefined,'DELETE');assert.equal(await status(owner),404);
    assert.ok(!await visible(owner,'archive'));assert.deepEqual(errors,[]);
    await record({avatar:true,privateArchive:true,expiry:true,highlight:true,block:true,unpin:true,delete:true,errors});
  }catch(error){await shot(p,'failure');throw error}
}
