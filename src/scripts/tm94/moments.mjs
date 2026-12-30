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
    await button('Bưu thiếp · Check-in đã chia sẻ').click();
    await p.locator('.tm-studio-place').waitFor();
    const card=p.locator('.tm-keepsake[data-source=post]>button').filter({hasText:'Vịnh Hạ Long'}).first();
    const room=p.locator('dialog.tm-card-room[open]'),tool=name=>room.getByRole('button',{name,exact:true}).first();
    const artwork='/v1/postcards/post/'+photo.id;
    const saveCard=async()=>{
      const [response]=await Promise.all([p.waitForResponse(r=>r.url().endsWith(artwork)&&r.request().method()==='POST'),tool('Lưu').click()]);
      if(!response.ok())assert.fail('postcard save '+response.status()+' '+(await response.json()).code);
      await room.waitFor({state:'hidden'});
    };
    const openCard=async()=>{
      await card.click();await room.waitFor();assert.equal(await room.locator('.tm-tool-modes').count(),0);await tool('Chỉnh sửa').click();await room.locator('.tm-room-save:enabled').waitFor();await wait(370);
    };
    await card.waitFor();
    for(const width of [390,1440,320]){
      await p.setViewportSize({width,height:width===320?680:width===390?844:900});
      await p.locator('.tm-card-shelf').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
      await wait(550);await shot(p,'postcards-'+width);
    }
    await p.setViewportSize({width:390,height:844});await openCard();
    await shot(p,'editor-390');
    await tool('Ảnh in').click();await wait(460);await shot(p,'photo-390');
    await tool('Tranh vẽ').click();await tool('Đổi nét vẽ').click();
    await room.locator('input[type=file]').setInputFiles(file);
    await tool('Băng dính').click();
    const turn=room.locator('input[type=range][min="-180"]').first();
    await turn.fill('-17');
    const panel=room.locator('.tm-print-canvas');
    const dims=await panel.boundingBox();
    await p.mouse.move(dims.x+dims.width*.265,dims.y+dims.height*.33);
    await p.mouse.down();await p.mouse.move(dims.x+dims.width*.3,dims.y+dims.height*.35,{steps:9});await p.mouse.up();
    await tool('Chữ').click();await room.locator('textarea').fill('Hẹn mùa gió tới');
    await turn.fill('14');
    await tool('Dấu').click();await room.locator('.tm-press-marks button').last().click();
    await tool('Hoàn tác').click();
    await tool('Làm lại').click();
    await tool('Xem trước').click();await wait(380);await shot(p,'personal-390');
    for(const width of [320,1440]){
      await p.setViewportSize({width,height:width===320?680:900});await wait(370);
      assert.ok(await room.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.querySelector('.tm-dialog-body').scrollWidth<=el.querySelector('.tm-dialog-body').clientWidth+1));
      await shot(p,'personal-'+width);
    }
    const [fileOut]=await Promise.all([p.waitForEvent('download'),tool('Tải bưu thiếp').click()]);
    const {default:sharp}=await import('sharp');const meta=await sharp(await fileOut.path()).metadata();
    assert.deepEqual([meta.width,meta.height],[1500,1000]);
    await saveCard();
    const saved=await call(owner,artwork);
    assert.equal(saved.design.layers.length,6);assert.equal(saved.shared,false);
    assert.ok(Math.abs(saved.design.layers[3].x-.30)<.012);assert.equal(saved.design.layers[3].rotation,-17);
    assert.equal(saved.design.layers[4].rotation,14);
    assert.equal((await call(other,artwork)).design,null);
    await p.reload();await openCard();
    await tool('Công khai').click();await tool('Xem lại').click();
    await room.locator('.tm-print-sharing').waitFor();await saveCard();
    assert.equal((await call(other,artwork)).design.layers[4].text,'Hẹn mùa gió tới');
    await openCard();await tool('Xóa bản thiết kế').click();
    await button('Xóa thiết kế').click();await room.waitFor({state:'hidden'});
    assert.equal((await call(owner,artwork)).design,null);assert.equal((await call(other,artwork)).design,null);
    await record({postcards:true,privateDesign:true,photoAndRotation:true,publishAndReset:true});
    await p.setViewportSize({width:390,height:844});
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
    await modal.locator('.tm-story-preview canvas').waitFor();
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
    await shot(p,'archive');
    await button('Ghim vào chuyến').click();
    const privateAlbum=p.getByRole('dialog',{name:'Ghim vào chuyến',exact:true});
    const tripField=privateAlbum.locator('select').first();
    await tripField.locator('option').nth(1).waitFor({state:'attached'});
    const chosen=await tripField.selectOption({index:1});
    await privateAlbum.getByRole('button',{name:'Lưu vào album riêng'}).click();
    await privateAlbum.waitFor({state:'hidden'});
    assert.equal(await button('Ghim vào chuyến').getAttribute('aria-pressed'),'true');
    assert.equal(await status(other),404);
    const album=await p.context().newPage();
    try {
      for(const width of [390,1440]){
        await album.setViewportSize({width,height:width===390?844:900});
        await album.goto('/trips/'+chosen[0]+'/memories');
        await album.locator('.tm-pinned-stories img').first().waitFor({timeout:9000});
        await album.getByRole('button',{name:'Mở khoảnh khắc 1'}).click();
        await album.locator('.tm-story-print img').waitFor({timeout:9000});
        await shot(album,'pin-'+width);
        await album.keyboard.press('Escape');
      }
    }finally{await album.close();await p.bringToFront()}
    await record({privateTripPin:true,widths:[390,1440],other:404});
    await button('Ghim tin nổi bật').click();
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
      await p.locator('.tm-passport-nav summary').click();await button('Kho riêng').click();await wait(500);
      const title=p.locator('.tm-moment-library .tm-moment-star span').filter({hasText:'Hồ trên cao'}).first();
      await title.waitFor();
      assert(await title.evaluate(n=>n.scrollWidth<=n.clientWidth+1 && n.scrollHeight<=n.clientHeight+1),
        'Highlight title clipped at '+width);
      await shot(p,'private-'+width);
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
      assert.deepEqual(metrics.labels,['Ảnh','Bài chữ','Bưu thiếp','Cẩm nang']);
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
    await modal.locator('.tm-story-preview canvas').waitFor();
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
    await p.goto('/profile?view=visits');await p.setViewportSize({width:390,height:844});
    const add=p.locator('.tm-card-shelf .tm-postmark-cta');
    await add.click();
    const finder=p.locator('.tm-postmark-picker');
    await finder.locator('input').fill('singapore');
    const singapore=finder.locator('.tm-world-hit').filter({hasText:/Singapore/}).first();
    await singapore.waitFor();await wait(350);await shot(p,'world-search');
    await singapore.click();
    await p.locator('.tm-postmark-confirm').waitFor();await wait(350);await shot(p,'confirm-stamp');
    await button('Tôi đã ghé nơi này').click();
    await tool('Chỉnh sửa').click();await room.locator('.tm-room-save:enabled').waitFor();
    await tool('Biển').click();await wait(350);await shot(p,'outside');
    await tool('Mở bưu thiếp').click();await wait(700);
    await tool('Đã đăng').click();await room.locator('.tm-clippings button').filter({hasText:/Trên vịnh/}).first().click();
    await tool('Viền mực').click();
    await room.locator('summary').first().click();await room.locator('.tm-crop input').first().fill('165');
    await room.locator('.tm-crop input').nth(1).fill('63');
    await tool('Đã đăng').click();await tool('Khoảnh khắc').click();
    await room.locator('.tm-clippings button').filter({hasText:'Chiều trên vịnh'}).first().click();
    await tool('Băng dính').click();
    const dragOnPaper=async(points)=>{
      const rect=await panel.boundingBox();let started=false;
      for(const [x,y] of points){
        await p.mouse.move(rect.x+rect.width*x,rect.y+rect.height*y,{steps:started?6:1});
        if(!started){await p.mouse.down();started=true}
      }
      await p.mouse.up();
    };
    await dragOnPaper([[.68,.51],[.56,.55]]);
    await room.locator('.tm-print-block>label input[type=range][min="-180"]').first().fill('12');
    await tool('Xếp ảnh tự động').click();
    await tool('Vẽ').click();await tool('Đỏ gạch').click();
    await dragOnPaper([[.5,.33],[.47,.285],[.446,.3],[.46,.353],[.5,.403],[.538,.32],[.534,.28],[.5,.33]]);
    await tool('Chữ').click();await room.locator('textarea').fill('Hẹn nhau mùa gió tới');
    await dragOnPaper([[.49,.829],[.47,.843]]);
    await tool('Thêm trang').click();await tool('4:5').click();
    await tool('Chữ').click();await room.locator('textarea').fill('Buổi sáng ở Singapore');
    await tool('Nền').click();await tool('Nhân đôi trang').click();
    await tool('Chuyển trang về trước').click();await tool('Xóa trang').click();
    await p.locator('dialog[role=alertdialog]').getByRole('button',{name:'Xóa trang',exact:true}).click();
    await tool('Trang 2').click();await wait(530);await shot(p,'portrait-page');
    await tool('Bên trong').click();await tool('Công khai').click();
    await tool('Xem trước').click();await wait(660);await shot(p,'inside-390');
    await tool('Lưu').click();await room.waitFor({state:'hidden'});
    const state=await call(owner,'/v1/postcards/stamp/world-g1880252');
    assert.equal(state.shared,true);assert.equal(state.pages.length,1);assert.equal(state.pages[0].ratio,80);
    assert.ok((await call(other,base+'/postcards')).items.some(row=>row.placeId==='world-g1880252'));
    assert.deepEqual(state.memories.map(m=>m.source).sort(),['post','story']);
    assert.ok(state.inside.layers.some(layer=>layer.kind==='drawing'&&layer.lines[0].length>=12));
    assert.equal(state.inside.layers.find(layer=>layer.source==='post').crop.zoom,1.65);
    await visitor.bringToFront();
    await visitor.goto('/u/'+handle+'?view=visits');
    const publicTile=visitor.locator('.tm-keepsake[data-source=album]>button').filter({hasText:'Singapore'}).first();
    await publicTile.click();
    const publicRoom=visitor.locator('dialog.tm-card-room[open]');
    await publicRoom.getByRole('button',{name:'Bên trong',exact:true}).click();
    await publicRoom.locator('.tm-linked-posts a').waitFor();
    assert.equal(await publicRoom.locator('.tm-room-save,.tm-print-tools').count(),0);
    await wait(600);await shot(visitor,'public-book');
    await visitor.keyboard.press('Escape');await p.bringToFront();
    await p.goto('/places/world-g1880252');
    await p.locator('.tm-place-stamp-slot .tm-postmark-cta').first().click();
    await button('Tôi đã ghé nơi này').click();
    await room.waitFor();await tool('Bên trong').click();await wait(900);
    await shot(p,'reopened-390');
    const link=room.locator('.tm-linked-posts a').first();
    assert.equal(await link.getAttribute('href'),'/posts/'+photo.id);
    const [detail]=await Promise.all([p.waitForEvent('popup'),link.click()]);
    await detail.waitForURL('**/posts/'+photo.id);await detail.getByText('Trên vịnh',{exact:false}).first().waitFor();await detail.close();
    await p.keyboard.press('Escape');await room.waitFor({state:'hidden'});
    await p.goto('/profile?view=visits');
    await p.setViewportSize({width:1440,height:900});
    const manual=p.locator('.tm-keepsake[data-source=stamp]>button');
    await manual.waitFor();assert.equal(await manual.count(),1);
    await manual.click();await tool('Bên trong').click();await wait(950);await shot(p,'inside-1440');
    await tool('Chỉnh sửa').click();await tool('Gỡ check-in').click();await wait(430);await shot(p,'remove-card');await button('Gỡ bưu thiếp').click();
    await room.waitFor({state:'hidden'});await manual.waitFor({state:'detached'});
    await record({profileStamp:true,sides:true,pen:true,post:true,story:true,reopen:true,remove:true});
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
