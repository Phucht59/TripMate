// Use actual post uploads, comments and follow permissions in the disposable
// local session. Never substitute a fixed response for the community feed.
import assert from 'node:assert/strict';
import {call,makePhotoPost} from '../m6-pilot.mjs';
import {ownerOf,key} from './trip-fixture.mjs';

async function fixture(p,login){
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  const reader=await ownerOf(p),writer=await login(1);
  await call(reader,'/v1/profiles/demo-companion/follow',{enabled:true},'PUT');
  const landscape=await makePhotoPost(writer,{body:'Buổi sớm trên vịnh, nhìn từ boong tàu.',
    files:[['m6-boat','Cửa Vạn · David Stanley · CC BY 4.0']],placeIds:['ha-long']});
  const status=await call(writer,'/v1/community',{operationId:key(),kind:'status',visibility:'public',
    body:'Có ai biết chỗ ăn sáng gần bến tàu không?',placeIds:[],mediaIds:[],guideId:null});
  const portrait=await makePhotoPost(writer,{body:'Bánh cuốn chả mực trước khi ra vịnh.',
    files:[['m6-cha-muc','Chả mực · Lonnaemmittin163 · CC BY-SA 4.0']],placeIds:[],visibility:'followers'});
  const comments='/v1/posts/'+portrait.id+'/comments';
  const conversation=['Quán mở mấy giờ vậy?', 'Bọn mình ghé lúc bảy giờ, quán đã mở rồi.',
    'Có gần bến tàu không?', 'Đi bộ mất chừng mười phút nếu xuất phát từ chợ.',
    'Nhóm mình có sáu người, có cần đặt chỗ trước không?', 'Nên đến sớm một chút nhé.',
    'Mình cũng định đi vào cuối tuần này!', 'Nhớ thử cả nước chấm ở đây nữa.',
    'Có quán cà phê nào gần đó không?', 'Đi thêm một đoạn ra bờ biển là có.'];
  for(const [i,body] of conversation.entries()){
    await call(i%2?writer:reader,comments,{operationId:key(),body,placeIds:[]});
  }
  return {reader,writer,comments,portrait,landscape,status};
}

export async function run({p,f,login,record,shot,wait}){
  const before=process.env.TRIPMATE_TM94_BEFORE==='on',prefix=before?'before-':'';
  const errors=[];
  p.on('pageerror',e=>errors.push(e.name));
  const {reader,writer,comments,portrait,landscape,status}=await fixture(p,login);
  p.setDefaultTimeout(9000);
  const capture=name=>shot(p,prefix+name);
  const card=post=>p.locator('.tm-feed [data-feed-id="'+post.id+'"]');
  const trigger=card(portrait).locator('.tm-photo-story a').first();
  const dialog=p.locator('.tm-dialog-post-detail[open]');
  const viewer=dialog.locator('.tm-detail-photo img').first();
  const editor=dialog.locator('.tm-discussion-compose textarea');
  const thread=dialog.locator('.tm-discussion-scroll');
  const go=async entry=>{
    await entry.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(340);
  };
  const overflow=()=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  try{
    for(const [width,height,theme] of [[1536,735,'dark'],[1920,910,'light'],[390,844,'dark']]){
      const desktop=width>1000;
      const home=width===1920?'/community?feed=following':'/community?feed=for-you';
      await p.setViewportSize({width,height});
      await p.emulateMedia({colorScheme:theme,reducedMotion:width===1920?'reduce':'no-preference'});
      await p.goto(home);await card(portrait).waitFor();await wait(540);
      await capture('header-'+width);
      const metrics=[];
      for(const [type,item] of [['landscape',landscape],['status',status],['portrait',portrait]]){
        const post=card(item);
        await go(post);
        if(type!=='status'){
          await post.locator('.tm-photo-story img').first().waitFor();
          await go(post);
        }
        const row=await post.evaluate(el=>{
          const box=node=>{
            const {x,y,width,height}=node.getBoundingClientRect();
            return {x:Math.round(x),y:Math.round(y),width:Math.round(width),height:Math.round(height)};
          };
          const photo=el.querySelector('.tm-photo-story img');
          return {card:box(el),heading:box(el.querySelector('.tm-post-heading')),actions:box(el.querySelector('.tm-post-actions')),
            ...(photo?{frame:box(el.querySelector('.tm-photo-story')),natural:[photo.naturalWidth,photo.naturalHeight],fit:getComputedStyle(photo).objectFit}:{})};
        });
        metrics.push(row);await record({type,width,...row});await capture(type+'-'+width);
        assert.ok(await overflow()<=1);
        if(type==='portrait')assert.ok(Math.abs(row.natural[0]/row.natural[1]-9/16)<.01);
        if(type==='landscape')assert.ok(row.natural[0]>row.natural[1]);
      }
      if(desktop&&!before){
        const first=metrics[0].card;
        assert.ok(first.width>=475);
        for(const {card,heading,actions,frame} of metrics){
          assert.ok(Math.abs(card.width-first.width)<=2 && Math.abs(card.x-first.x)<=2,'feed edges shift between post types');
          assert.ok(Math.abs(heading.x-actions.x)<=6 && actions.width>=card.width-64);
          if(frame)assert.ok(frame.width>=card.width-56 && frame.height<=height);
        }
      }
      const origin=await trigger.boundingBox();
      if(width===1920){await trigger.focus();await p.keyboard.press('Enter')}
      else await trigger.click();
      await viewer.waitFor();await wait(480);
      await capture('detail-'+width);
      if((!desktop||before)&&!await editor.isVisible())await dialog.locator('.tm-thread-pull:visible,.tm-view-toggle:visible').first().click();
      await editor.waitFor();await dialog.locator('.tm-reply').first().waitFor();await wait(380);
      const media=await viewer.boundingBox(),text=await thread.boundingBox(),input=await editor.boundingBox();
      await record({type:'detail',width,media,text,input,overflow:await overflow()});
      await capture('thread-'+width);
      if(desktop&&!before){
        assert.ok(media&&media.width>=410&&media.height>=360);
        assert.equal(await viewer.evaluate(e=>getComputedStyle(e).objectFit),'contain');
        assert.ok(media.x+media.width<=text.x+2&&text.width>=300,'desktop split view');
        assert.ok(text.y+text.height<=input.y+2&&input.y+input.height<=height,'visible fixed editor');
        await thread.evaluate(el=>{el.scrollTop=el.scrollHeight});await wait(200);
        assert.ok(await thread.evaluate(el=>el.scrollTop>0),'long discussion scrolls independently');
        assert.ok(Math.abs((await editor.boundingBox()).y-input.y)<=2);
        assert.ok(Math.abs((await viewer.boundingBox()).y-media.y)<=2);
        await capture('thread-end-'+width);
        if(width===1536){
          assert.ok(await p.evaluate(()=>matchMedia('(hover:hover) and (pointer:fine)').matches));
          const heart='/v1/posts/'+portrait.id+'/heart';
          let likes=0;
          const track=req=>{if(req.method()==='PUT'&&req.url().endsWith(heart))likes++};
          p.on('request',track);
          try{
            const submitted=p.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith(heart));
            await viewer.dblclick();assert.equal((await submitted).status(),200);
            await dialog.locator('.tm-heart[aria-pressed=true]').waitFor();
            await viewer.dblclick();await wait(420);
            assert.equal(likes,1);
            assert.equal((await call(reader,'/v1/posts/'+portrait.id)).hearted,true);
            await record({type:'photo-double-click',width,likes});
          }finally{p.off('request',track)}
        }
      }
      const body='Mình sẽ ghé thử vào ngày '+(width===1536?'thứ sáu':width===1920?'thứ bảy':'chủ nhật')+'.';
      await editor.fill(body);
      const keyboard=width===1920&&!before;
      if(keyboard){
        await editor.press('End');await editor.press('Shift+Enter');
        assert.equal(await editor.inputValue(),body+'\n');
        await editor.press('Backspace');
      }
      const sent=p.waitForResponse(r=>r.url().endsWith(comments)&&r.request().method()==='POST');
      if(keyboard)await editor.press('Enter');
      else await dialog.locator('.tm-discussion-compose button[type=submit]').click();
      assert.equal((await sent).status(),200);
      await dialog.locator('.tm-reply').filter({hasText:body}).first().waitFor();
      assert.equal((await call(reader,comments)).items.filter(row=>row.body===body).length,1);
      await wait(360);await capture('posted-'+width);
      if(width===1920)await p.goBack();else await p.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});await p.waitForURL('**'+home);await wait(650);
      const delta=Math.round((await trigger.boundingBox()).y-origin.y);
      const focused=await trigger.evaluate(el=>el===document.activeElement);
      await record({type:'return',width,delta,focused,keyboardSubmit:keyboard});
      if(desktop&&!before)assert.ok(Math.abs(delta)<=4&&focused,'return to origin and restore keyboard focus');
      await go(card(status));
      // Hold each real response separately. A fast emulator otherwise paints
      // the post and replies together, hiding the intermediate panel sizes.
      const postPath='**/v1/posts/'+status.id;
      const delayed=async route=>{await wait(route.request().url().includes('/comments')?680:300);await route.continue()};
      const repliesPath=postPath+'/comments**';
      await p.route(postPath,delayed);await p.route(repliesPath,delayed);
      try {
        await card(status).locator('.tm-post-actions a[href*="/posts/"]').first().click();
        const close=dialog.locator('.tm-dialog-header > button:last-child');
        await close.waitFor();
        const top=async()=>Math.round((await close.boundingBox()).y);
        const opening=await top();
        await editor.waitFor();
        const loaded=await top();
        await thread.locator('.tm-first-comment').waitFor();
        await wait(430);
        const ready=await top();
        await record({type:'text-close',width,opening,loaded,ready});
        if(!before)assert.ok(Math.max(opening,loaded,ready)-Math.min(opening,loaded,ready)<=4,'text close button stays put');
      } finally {
        await p.unroute(postPath,delayed);await p.unroute(repliesPath,delayed);
      }
      assert.equal(await viewer.count(),0);assert.ok(await overflow()<=1);
      await capture('text-detail-'+width);await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
    }
    if(!before){
      // Create the album last to preserve the original ordering of the three
      // single-post snapshots and exercise a new page with no saved slide.
      const album=await makePhotoPost(writer,{body:'Hai góc vịnh Hạ Long.',placeIds:['ha-long'],
        files:[['ha-long','Vịnh · lumoplank · CC0'],['m6-rock','Đảo · Radek Kucharski · CC BY 2.0']]});
      const home='/community?feed=following';
      await p.setViewportSize({width:1536,height:735});
      await p.emulateMedia({colorScheme:'dark',reducedMotion:'no-preference'});
      await p.goto(home);
      const post=card(album),links=post.locator('.tm-photo-story a');
      const feedStep=post.locator('.tm-album-step');
      await post.waitFor();await go(post);
      const checkTile=async index=>{
        const slide=links.nth(index);
        await slide.locator('img').waitFor();await wait(460);
        assert.ok(await slide.evaluate(el=>{
          const box=el.getBoundingClientRect(),strip=el.parentElement.getBoundingClientRect();
          return Math.abs(box.left-strip.left)<=3 && box.width>400;
        }),'selected feed photo fills the visible slot');
      };
      await checkTile(0);
      await feedStep.getByRole('button',{name:'Ảnh tiếp theo'}).click();await checkTile(1);
      await capture('album-feed-1536');
      await feedStep.getByRole('button',{name:'Ảnh trước'}).click();await checkTile(0);
      await links.first().focus();
      for(const [key,index] of [['ArrowRight',1],['ArrowLeft',0]]){
        await p.keyboard.press(key);await checkTile(index);
        assert.ok(await links.nth(index).evaluate(n=>n===document.activeElement));
      }
      const origin=await links.first().boundingBox();
      await p.keyboard.press('Enter');await dialog.waitFor();await editor.waitFor();
      const nav=dialog.locator('.tm-gallery-nav');
      const checkPhoto=async index=>{
        const image=dialog.locator('.tm-detail-photo img[alt*="Ảnh '+index+' trên 2"]');
        await image.waitFor();await image.evaluate(el=>el.decode());
        assert.equal(await nav.locator('span').innerText(),index+' / 2');
        const badge=await nav.locator('span').boundingBox();
        const next=await nav.locator('button').last().boundingBox();
        assert.ok(badge.y+badge.height < next.y,'photo number stays clear of the next arrow');
        assert.equal(new URL(p.url()).pathname,'/posts/'+album.id);
      };
      await checkPhoto(1);
      await nav.getByRole('button',{name:'Ảnh tiếp theo'}).click();await checkPhoto(2);
      await wait(360);await capture('album-detail-1536');
      await nav.getByRole('button',{name:'Ảnh trước'}).click();await checkPhoto(1);
      await nav.locator('button').first().focus();
      await p.keyboard.press('ArrowRight');await checkPhoto(2);
      await p.keyboard.press('ArrowLeft');await checkPhoto(1);
      // Arrow keys inside a comment are editing commands, not gallery controls.
      await editor.fill('Hạ Long');await editor.press('ArrowLeft');
      assert.equal(await nav.locator('span').innerText(),'1 / 2');
      await editor.fill('');
      const panel=await dialog.boundingBox();
      assert.ok(panel.x>30);
      await p.mouse.click(12,100);
      await dialog.waitFor({state:'hidden'});await p.waitForURL('**'+home);await wait(650);
      const delta=Math.round((await links.first().boundingBox()).y-origin.y);
      assert.ok(Math.abs(delta)<=4 && await links.first().evaluate(el=>el===document.activeElement));
      await record({type:'album',width:1536,feedButtons:true,feedKeyboard:true,
        readerButtons:true,readerKeyboard:true,editorArrows:true,backdrop:true,delta});
    }
    if(!before){
      const guide=await call(reader,'/v1/community',{operationId:key(),kind:'trip',visibility:'public',
        body:'Lịch trình cuối tuần của mình ở Hạ Long.',guideId:f.guideId,guideVersion:1,mediaIds:[],placeIds:[]});
      for(const width of [390,1440]){
        await p.setViewportSize({width,height:844});
        await p.emulateMedia({colorScheme:width===390?'dark':'light'});
        await p.goto('/community?feed=for-you');await card(guide).waitFor();await go(card(guide));
        const box=card(guide).locator('.tm-post-guide');
        await box.waitFor();
        assert.ok(await box.locator('a').count()>0 || await box.getAttribute('href'));
        assert.ok(await overflow()<=1);await capture('guide-'+width);
      }
    }
    assert.deepEqual(errors,[]);await record({errors,complete:true});
  }catch(e){await capture('failure').catch(()=>{});throw e}
}
