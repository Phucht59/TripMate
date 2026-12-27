import { proposalAddress } from './check-long-address.mjs';
import assert from 'node:assert/strict';

// Synthetic JPEG GPS IFD at the Hội An fixture. Never read a personal camera roll.
async function photoWithFix(page){
  const url=await page.evaluate(async()=>{
    const image=new Image();
    image.src='/assets/catalog/hoi-an-evening.webp';
    await image.decode();
    const canvas=document.createElement('canvas');
    canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    canvas.getContext('2d').drawImage(image,0,0);
    return canvas.toDataURL('image/jpeg');
  });
  const jpeg=Buffer.from(url.split(',')[1],'base64');
  const tiff=Buffer.alloc(128);
  tiff.write('II'); tiff.writeUInt16LE(42,2); tiff.writeUInt32LE(8,4);
  tiff.writeUInt16LE(1,8);
  function tag(at,id,type,n,value){
    tiff.writeUInt16LE(id,at);tiff.writeUInt16LE(type,at+2);
    tiff.writeUInt32LE(n,at+4);tiff.writeUInt32LE(value,at+8);
  }
  tag(10,0x8825,4,1,26);
  tiff.writeUInt16LE(4,26);
  tag(28,1,2,2,78);tag(40,2,5,3,80);
  tag(52,3,2,2,69);tag(64,4,5,3,104);
  [15,52,46,108,20,6].forEach((v,i)=>{
    tiff.writeUInt32LE(v,80+8*i);tiff.writeUInt32LE(1,84+8*i);
  });
  return {name:'pho-co.jpg',mimeType:'image/jpeg',buffer:Buffer.concat([
    jpeg.subarray(0,2),Buffer.from([255,225,0,136,69,120,105,102,0,0]),tiff,jpeg.subarray(2)
  ])};
}

export async function checkPhotoSharing(page,shot){
  const group={id:'mygroup',kind:'trip',tripId:'trip0',members:[{handle:'linh',displayName:'Linh Trần'}],title:'Nhóm Phố lên đèn'};
  await page.route('**/v1/inbox?box=main',r=>r.fulfill({json:{items:[group],nextCursor:null}}));
  const button=name=>page.getByRole('button',{name,exact:true});
  let tickets = 0;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const pins=process.argv.includes('--post-pins');
  const albumCheck=process.argv.includes('--album-check');
  const enterPlace=process.argv.includes('--enter-place');
  const locationTap=process.argv.includes('--location-tap');
  const relink=process.argv.includes('--relink');
  const audienceView=process.argv.includes('--audience-view');
  const audiencePages=process.argv.includes('--audience-pages');
  const tagGroup=process.argv.includes('--tag-group');
  if(tagGroup)group.members.push(...Array.from({length:7},(_,i)=>({handle:'ban'+i,displayName:'Bạn đồng hành '+(i+2)})),{handle:'may-trang',displayName:'Nguyễn Thảo'});
  const english=(tagGroup||audienceView||audiencePages)&&process.argv.includes('--english');
  const heldAudience=process.argv.includes('--hold-audience');
  const firstError=process.argv.includes('--first-error');
  const older=Promise.withResolvers();
  const inbox=[];
  if(audiencePages)await page.route('**/v1/inbox?box=main*',async r=>{
    const cursor=new URL(r.request().url()).searchParams.get('cursor');
    inbox.push(cursor);
    if(firstError&&inbox.length===1)return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
    if(!cursor)return r.fulfill({json:{items:[{kind:'direct',id:'dm',participant:group.members[0]}],nextCursor:'next'}});
    if(inbox.length===2)return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
    if(cursor==='next')return r.fulfill({json:{items:[],nextCursor:'older'}});
    if(heldAudience)await older.promise;
    return r.fulfill({json:{items:[...Array.from({length:8},(_,i)=>({...group,id:'other'+i,title:i===0?group.title:'Nhóm khác '+i,tripId:'different'+i,
      members:[{handle:'linh-hue',displayName:'Linh Trần'}]})),group],nextCursor:null}});
  });
  const singlePost=tagGroup||audienceView||audiencePages||relink||locationTap||enterPlace||albumCheck||pins||process.argv.includes('--post-address');
  const attempts = [];
  await page.route('**/v1/media/upload-intent',async r=>{
    tickets++;
    await gate;
    await r.fulfill({json:{id:'asset',uploadUrl:null}});
  });
  await page.route('**/v1/community',async r=>{
    if (r.request().method() !== 'POST') return r.fallback();
    attempts.push(r.request().postDataJSON());
    if (attempts.length===1&&!singlePost) return r.abort();
    await r.fulfill({json:{id:singlePost?'address-test':'visit'}});
  });
  if(singlePost){
    await page.route('**/v1/posts/address-test',async route=>{
      assert.equal(attempts.length,1);
      const {kind,location,body,mediaIds,visibility,placeIds}=attempts[0];
      await route.fulfill({json:{id:'address-test',kind,location,body,mediaIds,visibility,placeIds,
        author:{displayName:'An',handle:'an'},createdAt:Date.now(),heartCount:0,hearted:false,canDelete:true}});
    });
    const variant=process.argv.includes('--before')?'before':'after';
    const engine=page.context().browser().browserType().name();
    const location=page.locator('.tm-location-field input');
    const publish=button(english?'Post':'Đăng bài');
    const gpsTap=locationTap&&process.argv.includes('--current');
    const photo=audienceView||relink||locationTap&&!gpsTap||albumCheck||process.argv.includes('--with-photo');
    if(photo){
      await button(english?'Share photos':'Chia sẻ ảnh').click();
      await page.locator('.tm-roll input').setInputFiles(await photoWithFix(page));
    }else await page.locator('.tm-composer-trigger button').first().click();
    const body=page.locator('dialog textarea');
    await body.fill('Hẹn nhau ở cổng số 3');
    if(locationTap){
      if(gpsTap){
        await button('Địa điểm').click();
        if(process.argv.includes('--gps-area')){
          await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
            getCurrentPosition:ok=>ok({coords:{latitude:16.454,longitude:107.545,accuracy:1200}})
          }}));
          await button('Dùng vị trí hiện tại').click();
          const suggestion=page.locator('.tm-location-hint button').filter({hasText:'Huế'});
          await suggestion.waitFor();
          assert.match(await suggestion.innerText(),variant==='before'?/Gần bạn/:/Khu vực gần đúng/);
          assert.equal(await location.inputValue(),'');
          if(engine==='chromium')await page.screenshot({path:'.local/launch/v4-gps-area-post-'+variant+'.png',animations:'disabled'});
          await button('Bỏ gợi ý vị trí').press('Enter');
          assert.equal(attempts.length,0);
          console.log('GPS area',variant,engine);
          return;
        }
        await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
          getCurrentPosition:ok=>ok({coords:{latitude:14.60064,longitude:108.29088,accuracy:15}})
        }}));
      }
      const read=button(gpsTap?'Dùng vị trí hiện tại':'Đọc vị trí từ ảnh đầu tiên');
      const hint=page.locator('.tm-location-hint button').filter({hasText:gpsTap?'Gần bạn':'Gần nơi chụp ảnh'});
      await read.click();
      await hint.waitFor();
      await button('Bỏ gợi ý vị trí').click();
      await read.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      const box=await read.boundingBox();
      const x=Math.round(box.x+60),y=Math.round(box.y+box.height/2);
      await page.evaluate(()=>{
        window.presses=[];
        document.addEventListener('click',e=>window.presses.push([e.target.closest('button')?.innerText,e.detail,performance.now()]),true);
      });
      await page.touchscreen.tap(x,y);
      await page.waitForTimeout(150);
      await page.touchscreen.tap(x,y);
      await page.waitForTimeout(250);
      const presses=await page.evaluate(()=>window.presses);
      console.log(engine,presses,gpsTap?await location.inputValue():await location.count());
      if(!gpsTap&&engine==='chromium')await page.screenshot({path:'.local/launch/v4-location-tap-'+variant+'.png'});
      assert.match(presses[0][0],gpsTap?/Dùng vị trí/:/Đọc vị trí/);
      assert.match(presses[1][0],gpsTap?/Gần bạn/:/Gần nơi chụp ảnh/);
      assert(presses[1][2]-presses[0][2]<350);
      if(variant==='after'){
        if(gpsTap)assert.equal(await location.inputValue(),'');
        else assert.equal(await location.count(),0);
        await page.waitForTimeout(200);
        if(gpsTap)await hint.press('Enter');
        else await page.touchscreen.tap(x,y);
      }
      assert.match(await location.inputValue(),gpsTap?/Măng Đen/:/Hội An/);
      assert.equal(await body.inputValue(),'Hẹn nhau ở cổng số 3');
      assert.equal(attempts.length,0);
      assert.equal(tickets,0);
      return;
    }
    if(!albumCheck&&!relink&&!audiencePages&&!tagGroup)await button(english?'Places':'Địa điểm').click();
    async function restore(){
      await button('Lưu nháp').click();
      await page.locator('dialog').waitFor({state:'hidden'});
      await page.reload();
      await page.locator('.tm-community').waitFor();
      await page.evaluate(async()=>{
        const {useSession,firebaseAuth}=await import('/src/lib/session.ts');
        if(firebaseAuth)throw Error('Local fixture only');
        const {useWorkspace}=await import('/src/state/workspace.ts');
        useWorkspace.getState().setActor('local');
        useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
      });
      await button('Viết tiếp bản nháp').click();
      assert.equal(await body.inputValue(),'Hẹn nhau ở cổng số 3');
      if(photo)await page.locator('.tm-roll img').waitFor();
    }
    let address;
    const unlink=process.argv.includes('--unlink');
    const closed=process.argv.includes('--closed');
    if(audienceView){
      address='Cổng phụ, 17 đường Trần Hưng Đạo';
      await location.fill(address);
      await location.press('Enter');
      await page.locator('.tm-photo-descriptions summary').click();
      const summary=page.locator('.tm-composer-author summary');
      const panel=page.locator('.tm-dialog-composer .tm-dialog-body');
      const indicator=page.locator('.tm-audience-return');
      const bottom=async()=>{
        await panel.evaluate(el=>el.scrollTop=el.scrollHeight);
        await page.waitForTimeout(250);
        assert(await summary.evaluate(el=>el.getBoundingClientRect().bottom<el.closest('.tm-dialog-body').getBoundingClientRect().top));
      };
      await bottom();
      if(engine==='chromium'&&!english)await page.screenshot({path:'.local/launch/v4-post-audience-view-'+variant+'.png',animations:'disabled'});
      if(variant==='before'){
        assert.equal(await indicator.count(),0);
        console.log(engine,'Audience hidden',await summary.textContent());
        return;
      }
      const followers=english?'Followers':'Người theo dõi';
      for(const [width,height,label] of [
        [320,568,english?'Public':'Công khai'],[390,420,group.title],
        [390,844,english?'Only me':'Chỉ mình tôi'],[1024,720,followers]
      ]){
        await page.setViewportSize({width,height});
        await bottom();
        assert.equal(await indicator.textContent(),await summary.textContent());
        assert(await indicator.evaluate(el=>el.offsetHeight>=44 && el.parentElement.scrollWidth<=el.parentElement.clientWidth));
        await indicator.click();
        const menu=page.locator('.tm-composer-author details[open]');
        await menu.getByRole('button',{name:label,exact:true}).click();
        assert.equal(await summary.textContent(),label);
        assert.equal(attempts.length,0);
      }
      await bottom();
      assert.equal(await indicator.textContent(),followers);
    }else if(enterPlace){
      const typed='Cổng phụ, 17 đường Trần Hưng Đạo';
      await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
        getCurrentPosition:ok=>{window.lateFix=()=>ok({coords:{latitude:14.60064,longitude:108.29088,accuracy:15}})}
      }}));
      await button('Dùng vị trí hiện tại').click();
      await location.fill(typed);
      await page.evaluate(()=>window.lateFix());
      await page.waitForTimeout(250);
      if(variant==='before')release();
      await location.press('Enter');
      await page.waitForTimeout(600);
      console.log('ENTER',engine,photo?'photo':'text',variant,await location.isVisible(),attempts.length,tickets);
      if(variant==='before'){
        await page.locator('.tm-dialog-composer').waitFor({state:'hidden'});
        if(photo)await page.locator('.tm-outbox a[href="/posts/address-test"]').waitFor();
        else await page.locator('.tm-post-content').getByText(typed,{exact:true}).waitFor();
        assert.equal(attempts.length,1);
        assert.equal(attempts[0].location,typed);
        assert.equal(tickets,Number(photo));
        if(engine==='chromium'&&!photo)await page.screenshot({path:'.local/launch/v4-enter-place-before.png'});
        return;
      }
      assert.equal(await location.inputValue(),typed);
      assert.equal(tickets,0);
      assert.equal(attempts.length,0);
      if(engine==='chromium'&&!photo)await page.screenshot({path:'.local/launch/v4-enter-place-after.png'});
      assert.equal(await page.locator('.tm-location-hint').count(),0);
      const clear=button('Xóa địa chỉ');
      await clear.click();
      assert.equal(await location.inputValue(),'');
      assert(await location.evaluate(el=>document.activeElement===el));
      await location.fill('A'.repeat(125));
      await location.press('Enter');
      assert(await location.evaluate(el=>document.activeElement===el));
      assert(await publish.isDisabled());
      await location.fill(typed);
      await location.dispatchEvent('keydown',{key:'Enter',isComposing:true});
      assert(await location.evaluate(el=>document.activeElement===el));
      await location.press('Enter');
      assert.equal(await location.inputValue(),typed);
      assert.equal(tickets,0);
      assert.equal(attempts.length,0);
      if(photo)await clear.click();
      else address=typed;
    }else if(tagGroup){
      const picker=page.locator('.tm-people-picker');
      const tag=button(english?'Tag':'Gắn thẻ');
      const person=picker.locator('button').filter({hasText:'Nguyễn Thảo'});
      const search=picker.locator('input[type=search]');
      await page.locator('.tm-composer-author summary').click();
      await button(group.title).click();
      const note='Hẹn nhau ở cổng số 3\n';
      await body.fill(note);
      await tag.click();
      await picker.waitFor();
      if(variant==='before'){
        assert.equal(await person.count(),0);
        assert.equal(await search.count(),0);
        if(engine==='chromium')await page.screenshot({path:'.local/launch/v4-tag-group-before.png'});
        await body.fill(note+'@may');
        await person.click();
        assert.equal(await body.inputValue(),note.trim()+' @may-trang ');
        console.log('Reproduced missing member and lost line break',engine);
        return;
      }
      await search.fill('nguyen thao');
      await search.press('Enter');
      assert.equal(await body.inputValue(),note);
      assert.equal(await picker.locator('button').count(),1);
      assert.equal(attempts.length,0);
      await person.scrollIntoViewIfNeeded();
      if(engine==='chromium'&&!english)await page.screenshot({path:'.local/launch/v4-tag-group-after.png'});
      await person.click();
      assert.equal(await body.inputValue(),note+'@may-trang ');
      await body.fill('x'.repeat(3995));
      await tag.click();
      await search.fill('@may-trang');
      assert(await person.isDisabled());
      assert.equal(await body.inputValue(),'x'.repeat(3995));
      await tag.click();
      await body.fill(note+'@thao');
      await person.click();
      assert.equal(await body.inputValue(),note+'@may-trang ');
      assert.equal(attempts.length,0);
    }else if(audiencePages){
      const menu=page.locator('.tm-composer-author details');
      const summary=menu.locator('summary');
      const more=menu.getByRole('button',{name:english?'Find more groups':'Tìm thêm nhóm',exact:true});
      const target=menu.getByRole('button',{name:/Nhóm Phố lên đèn.*@linh( |$)/u});
      await summary.click();
      await page.waitForLoadState('networkidle');
      assert.deepEqual(inbox,[null]);
      assert.equal(await target.count(),0);
      if(variant==='before'){
        assert.equal(await more.count(),0);
        if(engine==='chromium')await page.screenshot({path:'.local/launch/v4-audience-pages-before.png'});
        console.log('No group access from audience',engine);
        return;
      }
      if(!firstError)await more.click();
      const retry=menu.getByRole('button',{name:english?'Try again':'Thử lại',exact:true});
      await retry.waitFor();
      assert.equal(await menu.getAttribute('open'),'');
      await retry.click();
      await more.waitFor();
      if(firstError){
        await more.click();
        await page.waitForFunction(()=>document.querySelector('[data-find-groups]')?.getAttribute('aria-disabled')==='false');
      }
      await more.press('Enter');
      const initial=menu.locator('button[aria-pressed]').first();
      if(heldAudience){
        await page.keyboard.press('Home');
        assert(await initial.evaluate(el=>el===document.activeElement));
        older.resolve();
      }
      await target.waitFor();
      assert.equal(await menu.locator('button').filter({hasText:group.title}).count(),2);
      assert.equal(await menu.locator('button').filter({hasText:'@linh-hue'}).count(),1);
      assert.deepEqual(inbox,firstError?[null,null,'next','older']:[null,'next','next','older']);
      if(heldAudience)assert(await initial.evaluate(el=>el===document.activeElement),'Late page moved focus');
      else assert(await menu.locator('[data-audience-group]').first().evaluate(el=>el===document.activeElement));
      assert.equal(await menu.getAttribute('open'),'');
      assert.match(await summary.innerText(),english?/Followers/:/Người theo dõi/);
      assert.equal(attempts.length,0);
      assert.equal(tickets,0);
      await page.keyboard.press('End');
      assert(await target.evaluate(el=>el===document.activeElement));
      await page.waitForTimeout(300);
      assert(await target.evaluate(el=>{
        const {x,y,width,height}=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(x+width/2,y+height/2));
      }));
      if(!english&&!heldAudience&&!firstError&&engine==='chromium')await page.screenshot({path:'.local/launch/v4-audience-names-after.png'});
      await target.click();
      await summary.getByText(group.title).waitFor();
      assert.match(await page.locator('.tm-selected-group').innerText(),/@linh( |$)/);
      assert.equal(await menu.getAttribute('open'),null);
    }else if(relink){
      const audience=page.locator('.tm-composer-author summary').getByText(group.title);
      const link=button('Gắn với Phố lên đèn');
      const other=button('Gắn với Cuối tuần ở Đà Lạt');
      const remove=button('Bỏ liên kết chuyến đi');
      await other.waitFor();
      await link.click();
      await button('Chọn Nhóm Phố lên đèn').click();
      await audience.waitFor();
      await remove.click();
      await page.waitForTimeout(250);
      assert.equal(await link.count(),Number(variant==='after'));
      assert.equal(await other.count(),0);
      assert.equal(attempts.length,0);
      assert.equal(tickets,0);
      if(engine==='chromium')await page.screenshot({path:'.local/launch/v4-group-relink-'+variant+'.png',animations:'disabled'});
      if(variant==='before'){
        console.log('Blocked relink',engine);
        return;
      }
      await restore();
      await audience.waitFor();
      await link.waitFor();
      assert.equal(await other.count(),0);
      assert.equal(await remove.count(),0);
      if(!unlink){
        await link.click();
        await remove.waitFor();
        await page.locator('.tm-trip-hint small').filter({hasText:'Phố lên đèn'}).waitFor();
      }
      assert(await audience.isVisible());
      assert.equal(attempts.length,0);
      assert.equal(tickets,0);
    }else if(albumCheck){
      const read=Promise.withResolvers();
      const exif=button('Đọc vị trí từ ảnh đầu tiên');
      await exif.waitFor();
      await page.locator('.tm-trip-hint small').filter({hasText:'Phố lên đèn'}).waitFor();
      let reads=0;
      await page.route('**/v1/trips',async route=>{
        if(++reads>1)return route.fallback();
        await read.promise;
        if(closed)return route.fulfill({json:{items:[{available:false,id:'trip0'}],nextCursor:null}});
        await route.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
      });
      await restore();
      await button('Bỏ liên kết chuyến đi').waitFor();
      assert.equal(await exif.count(),Number(variant==='before'));
      assert(await button('Dùng vị trí hiện tại').isVisible());
      if(variant==='after'){
        assert(await publish.isDisabled());
        await page.locator('.tm-composer-form').evaluate(form=>form.requestSubmit());
      }
      read.resolve();
      if(variant==='after')await page.getByText(/Chưa kiểm tra được chuyến đi|Chuyến đã đóng/).waitFor();
      await page.waitForTimeout(300);
      assert.equal(reads,1);
      assert.equal(attempts.length,0);
      assert.equal(tickets,0);
      if(engine==='chromium'&&!closed&&!unlink)
        await page.screenshot({path:'.local/launch/v4-album-check-'+variant+'.png',animations:'disabled'});
      if(variant==='after'){
        assert(await publish.isDisabled());
        if(unlink){
          await page.evaluate(()=>{
            Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
              getCurrentPosition:ok=>{window.finishLocation=()=>ok({coords:{latitude:14.60064,longitude:108.29088,accuracy:15}})}
            }});
          });
          await button('Dùng vị trí hiện tại').click();
          await page.locator('.tm-compose-tools input[type=file]').setInputFiles(await photoWithFix(page));
          await button('Bỏ ảnh 2').waitFor();
          assert.equal(await exif.count(),0);
          await page.locator('.tm-strip-pick').first().click();
          await button('Bỏ ảnh 1').click();
          await exif.waitFor();
          await page.evaluate(()=>window.finishLocation());
          await exif.click();
          const hint=page.locator('.tm-location-hint');
          await hint.getByText(/Hội An/).waitFor();
          assert.equal(await hint.getByText(/Măng Đen/).count(),0);
          await button('Bỏ gợi ý vị trí').click();
          assert.equal(tickets,0);
        }
        if(unlink||closed)await button('Bỏ liên kết chuyến đi').click();
        else{
          await button('Kiểm tra lại chuyến đi').click();
          await page.locator('.tm-trip-hint small').filter({hasText:'Phố lên đèn'}).waitFor();
          assert.equal(reads,2);
        }
      }
    }else if(pins){
      await location.fill('Phố cổ');
      await page.locator('.tm-place-match').first().click();
      const read=Promise.withResolvers();
      let requests=0;
      await page.route('**/v1/places',async route=>{
        if(++requests>1)return route.fallback();
        await read.promise;
        if(process.argv.includes('--missing'))return route.fulfill({json:{items:[],nextCursor:null}});
        await route.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
      });
      await restore();
      if(variant==='after'){
        await button('Bỏ địa điểm Địa điểm 1').waitFor();
        assert(await publish.isDisabled());
        await page.locator('.tm-composer-form').evaluate(form=>form.requestSubmit());
      }
      read.resolve();
      if(variant==='after')await page.getByText(/Chưa xác nhận|Không tìm thấy địa điểm đã ghim/).first().waitFor();
      await page.waitForTimeout(300);
      assert.equal(attempts.length,0);
      assert.equal(tickets,0);
      assert.equal(requests,1);
      if(engine==='chromium'&&!photo&&!process.argv.includes('--missing'))
        await page.screenshot({path:'.local/launch/v4-post-pins-'+variant+'.png',animations:'disabled'});
      if(variant==='before'){
        assert.equal(await page.locator('.tm-composer-form [aria-label^="Bỏ địa điểm"]').count(),0);
      }else if(photo){
        await button('Tải lại tên địa điểm').click();
        await page.getByRole('button',{name:/Bỏ địa điểm Phố cổ/}).waitFor();
      }else await button('Bỏ địa điểm Địa điểm 1').click();
    }else{
      address=await proposalAddress(page,location,publish,variant,photo?'post-photo':'post-text',engine==='chromium',async raw=>{
        await restore();
        assert.equal(await location.inputValue(),raw);
        assert(await publish.isDisabled());
        assert.equal(attempts.length,0);
        assert.equal(tickets,0);
      });
      if(!address)return;
    }
    release();
    const sent=page.waitForResponse(res=>res.request().method()==='POST'&&res.url().endsWith('/v1/community'));
    await publish.click();
    const response=await sent;
    assert.equal(response.status(),200);
    if(photo)await page.locator('.tm-outbox a[href="/posts/address-test"]').waitFor();
    else if(tagGroup)await page.locator('.tm-post-content a[href="/u/may-trang"]').waitFor();
    else await page.locator('.tm-post-content').getByText(address??'Hẹn nhau ở cổng số 3',{exact:true}).waitFor();
    const data=response.request().postDataJSON();
    if(albumCheck){
      assert.equal(data.albumTripId,unlink||closed?undefined:'trip0');
      console.log('ALBUM',engine,variant,closed?'closed':'503',data.albumTripId);
    }
    if(relink){
      assert.equal(data.groupId,group.id);
      assert.equal(data.albumTripId,unlink?undefined:'trip0');
      console.log('Group album',engine,data.albumTripId);
    }
    if(tagGroup||audiencePages)assert.equal(data.groupId,group.id);
    assert.equal(data.visibility,tagGroup||relink||audiencePages?'private':'followers');
    assert.deepEqual(data.mediaIds,photo?['asset']:[]);
    assert.equal(data.location,address);
    assert.equal(data.body,tagGroup?'Hẹn nhau ở cổng số 3\n@may-trang ':'Hẹn nhau ở cổng số 3');
    assert.equal(data.kind,photo?'photo':'status');
    assert.equal(tickets,Number(photo));
    assert.equal(attempts.length,1);
    assert.deepEqual(data.placeIds,pins&&(photo||variant==='before')?['hoi-an']:[]);
    assert(!/latitude|longitude/.test(JSON.stringify(data)));
    console.log('PASS',engine,data.kind,audienceView?'review audience and publish':tagGroup?'tag group':audiencePages?'group pages':relink?'group album':albumCheck?'restore album':pins?['pins',variant,data.placeIds]:'restore, correct address, publish');
    return;
  }
  await button('Chia sẻ ảnh').click();
  await page.locator('.tm-roll input').setInputFiles(await photoWithFix(page));
  const hint=page.locator('.tm-location-hint').getByText(/Hội An/);
  await button('Đọc vị trí từ ảnh đầu tiên').waitFor();
  assert.equal(await hint.count(),0);
  await button('Đọc vị trí từ ảnh đầu tiên').click();
  await hint.waitFor();
  await button('Chọn Nhóm Phố lên đèn').waitFor();
  await shot('suggest');
  await hint.click();
  assert.match(await page.locator('.tm-location-field input').inputValue(),/Hội An/);
  await button('Chọn Nhóm Phố lên đèn').click();
  await button('Gắn thẻ').click();
  await page.locator('.tm-people-picker button').first().click();
  assert.equal(await page.locator('dialog textarea').inputValue(),'@linh ');
  await page.locator('dialog textarea').blur();
  await page.locator('.tm-composer-author summary').getByText(group.title).waitFor();
  await shot('group');
  await page.locator('.tm-location-field input').fill('');
  await button('Đọc vị trí từ ảnh đầu tiên').click();
  await button('Bỏ gợi ý vị trí').click();
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
      getCurrentPosition:(_,fail)=>fail({code:1})
    }});
  });
  await button('Dùng vị trí hiện tại').click();
  await page.getByText(/Bạn chưa cho phép định vị/).waitFor();
  assert(await button('Đăng bài').isEnabled());
  await page.evaluate(()=>{
    navigator.geolocation.getCurrentPosition=ok=>ok({coords:{latitude:14.60064,longitude:108.29088,accuracy:15}});
  });
  await button('Dùng vị trí hiện tại').click();
  await page.locator('.tm-location-hint').getByText(/Măng Đen/).click();
  assert.match(await page.locator('.tm-location-field input').inputValue(),/Măng Đen/);
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      if(this.name!=='drafts')return put.apply(this,args);
      IDBObjectStore.prototype.put=put;
      throw new DOMException('Full','QuotaExceededError');
    };
  });
  await button('Lưu nháp').click();
  await page.locator('dialog [role=alert]').filter({hasText:'Chưa lưu được'}).waitFor();
  assert(await button('Đăng bài').isEnabled());
  assert.equal(await page.locator('.tm-roll img').count(),1);
  await button('Lưu nháp').click();
  await page.locator('dialog').waitFor({state:'hidden'});
  await page.reload();
  await page.locator('.tm-community').waitFor();
  await page.evaluate(async()=>{
    const {useSession,firebaseAuth}=await import('/src/lib/session.ts');
    if(firebaseAuth)throw Error('Local fixture only');
    const {useWorkspace}=await import('/src/state/workspace.ts');
    useWorkspace.getState().setActor('local');
    useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
  });
  await button('Viết tiếp bản nháp').click();
  await page.locator('.tm-roll img').first().waitFor();
  assert.equal(await page.locator('dialog textarea').inputValue(),'@linh ');
  assert.match(await page.locator('.tm-location-field input').inputValue(),/Măng Đen/);
  const restored=await page.evaluate(async()=>{
    const {useWorkspace}=await import('/src/state/workspace.ts');
    const {preparePhoto}=await import('/src/lib/photoCodec.ts');
    const post=useWorkspace.getState().composer;
    const file=post.files[0];
    const bytes=await file.arrayBuffer();
    return [file.type,post.albumTripId,post.groupId,await preparePhoto(file)===file,new TextDecoder().decode(bytes).includes('Exif')];
  });
  assert.deepEqual(restored,['image/webp','trip0','mygroup',true,false]);
  await shot('resumed');
  await page.locator('.tm-composer-author summary').getByText(group.title).waitFor();
  await button('Đóng').click();
  await button('Bỏ bản nháp').click();
  await page.locator('dialog').waitFor({state:'hidden'});
  await page.setViewportSize({width:375,height:480});
  await button('Chia sẻ ảnh').click();
  await page.locator('.tm-roll input').setInputFiles(await photoWithFix(page));
  await button('Chọn Nhóm Phố lên đèn').click();
  await page.locator('dialog textarea').fill('Hội An @linh');
  assert.equal(tickets,0);
  await button('Đăng bài').click();
  await page.locator('dialog').waitFor({state:'hidden',timeout:1500});
  await page.locator('.tm-outbox').waitFor();
  assert.equal(attempts.length,0);
  await page.evaluate(()=>scrollTo({top:140,behavior:'instant'}));
  await page.waitForFunction(()=>window.scrollY>60);
  await page.setViewportSize({width:390,height:844});
  await button('Chia sẻ ảnh').click();
  await page.locator('dialog textarea').fill('Bài sau');
  await button('Đóng').click();
  await button('Lưu nháp').last().click();
  await page.locator('dialog').waitFor({state:'hidden'});
  await page.locator('.tm-mobile-bottom a[href="/explore"]').click();
  await page.waitForURL('**/explore');
  await page.getByRole('searchbox').waitFor();
  await shot('sending');
  release();
  await page.locator('.tm-outbox').getByText('Thử lại').waitFor();
  assert.equal(tickets,1);
  assert.equal(attempts[0].body,'Hội An @linh');
  assert.equal(attempts[0].groupId,'mygroup');
  assert.equal(attempts[0].visibility,'private');
  assert.deepEqual(attempts[0].mediaIds,['asset']);
  await page.reload();
  await page.evaluate(async()=>{
    const {useSession}=await import('/src/lib/session.ts');
    const {useWorkspace}=await import('/src/state/workspace.ts');
    useWorkspace.getState().setActor('local');
    useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
  });
  await page.locator('.tm-outbox').getByText('Tiếp tục').click();
  await page.locator('.tm-outbox a[href="/posts/visit"]').waitFor();
  assert.equal(new URL(page.url()).pathname,'/explore');
  assert.equal(tickets,1);
  assert.equal(attempts.length,2);
  assert.deepEqual(attempts[0],attempts[1]);
  await shot('sent');
  await button('Đóng thông báo').click();
  await page.evaluate(async()=>{
    const {useWorkspace}=await import('/src/state/workspace.ts');
    const {readDrafts,clearDrafts}=await import('/src/state/postDrafts.ts');
    const rows=await readDrafts('local');
    if(rows.length!==1 || rows[0].scope!=='main' || rows[0].post.body!=='Bài sau') throw Error('new draft lost');
    await clearDrafts('local','main');
    useWorkspace.getState().update('composer',rows[0].post);
  });
  console.log('PASS background upload, navigation, independent draft, interrupted confirmation and exact replay after reload');
  await page.evaluate(async()=>{
    const {useWorkspace}=await import('/src/state/workspace.ts');
    const {readDrafts,putDraft}=await import('/src/state/postDrafts.ts');
    if ((await readDrafts('local')).length) throw Error('discard left a saved photo');
    const post={...useWorkspace.getState().composer,body:'Private'};
    await putDraft('local','group:mygroup',post,()=>true);
    useWorkspace.getState().setActor('other');
    if ((await readDrafts('local')).length || (await readDrafts('other')).length) throw Error('cross-account draft');
  });
  await page.evaluate(async()=>{
    const {useWorkspace,blankPost}=await import('/src/state/workspace.ts');
    const {useSession}=await import('/src/lib/session.ts');
    const {enqueue}=await import('/src/state/postOutbox.ts');
    const {rememberPhoto}=await import('/src/lib/photoCodec.ts');
    const {readDrafts}=await import('/src/state/postDrafts.ts');
    useSession.setState({generation:2,user:{uid:'other',getIdToken:async()=>'local-fixture'}});
    const file=new File(['test'],'sample.webp',{type:'image/webp'});
    rememberPhoto(file);
    // Swap accounts before the ticket can finish and verify that no POST escapes.
    const original=window.fetch;
    let swapped=false, transfers=0;
    window.fetch=async (url,opts)=>{
      if (opts?.method==='PUT' || String(url).endsWith('/v1/community') && opts?.method==='POST') {
        transfers++;
        return new Response(null,{status:400});
      }
      if (!String(url).endsWith('/v1/media/upload-intent')) return original(url,opts);
      useWorkspace.getState().setActor('local');
      useSession.setState({generation:3,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
      swapped=true;
      return Response.json({id:'wrong-user',uploadUrl:'/fixture/wrong-user'});
    };
    enqueue({...blankPost(),kind:'photo',files:[file],operationId:'12345678901234567890'});
    for(let i=0;i<200&&!swapped;i++) await new Promise(done=>setTimeout(done,10));
    // The intent can finish after an account change. Wait for the real
    // uploader to release its lock before checking for leaked bytes or posts.
    await navigator.locks.request('tripmate-post:12345678901234567890',()=>{});
    window.fetch=original;
    if (!swapped || transfers || useWorkspace.getState().outbox.length || (await readDrafts('other')).length) throw Error('upload crossed accounts');
  });
  assert.equal(attempts.length,2);
  console.log('PASS quota failure, saved photo after reload, group, album, metadata, discard and no transfer on user change');
}
