import assert from 'node:assert/strict';
import sharp from 'sharp';
import {ownerOf} from './trip-fixture.mjs';
import {call} from '../m6-pilot.mjs';
export async function run({p:root,login,wait,baseURL,browser,dir,record}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const owner=await ownerOf(root);
  const viewer=await login(1);
  const state=await viewer.tab.context().storageState({indexedDB:true});
  const now=()=>Date.now();
  const action=(p,name)=>p.getByRole('button',{name,exact:true}).first();
  const loss=async (a,b)=>{
    const small=buffer=>sharp(buffer).resize(90,160,{fit:'fill'}).removeAlpha().raw().toBuffer();
    const [x,y]=await Promise.all([small(a),small(b)]);
    return x.reduce((sum,n,i)=>sum+Math.abs(n-y[i]),0)/x.length;
  };
  const stories=[];
  await root.setViewportSize({width:390,height:844});
  await root.goto('/community');
  const modal=root.locator('.tm-story-compose[open]');
  for(const [index,place] of ['hoi-an','da-lat'].entries()){
    await action(root,'Tạo tin').click();
    await modal.locator('input[type=file]').setInputFiles('apps/web/public/assets/catalog/'+place+'.webp');
    const stage=modal.locator('canvas');
    await stage.waitFor();
    await modal.getByRole('textbox',{name:'Chú thích'}).fill('Ngày '+(index+1));
    await action(modal,'Phóng to').click();
    await action(modal,'Thêm chữ').click();
    await modal.getByRole('textbox',{name:'Chữ trên ảnh'}).fill(index?'Đà Lạt 06:30':'Đêm phố Hội');
    await action(modal,'Nền chữ').click();
    await action(modal,'Xong').click();
    const preview=Buffer.from(await stage.evaluate(e=>e.toDataURL().split(',')[1]),'base64');
    const sent=root.waitForResponse(r=>r.url().endsWith('/v1/stories')&&r.request().method()==='POST');
    await action(modal,'Đăng tin').click();
    const id=(await (await sent).json()).id;
    assert.ok(id);stories.push(id);
    await modal.waitFor({state:'hidden'});
    const result=await root.request.get('/v1/stories/'+id+'/photo',{headers:owner.headers});
    assert.equal(result.status(),200);
    const bytes=await result.body(),meta=await sharp(bytes).metadata(),difference=await loss(preview,bytes);
    assert.equal(meta.width*16,meta.height*9);
    assert.ok(difference<14,'Preview mismatch '+difference);
    await record({published:index+1,width:meta.width,height:meta.height,meanRgbError:difference});
  }
  const list=(await call(viewer,'/v1/stories')).items;
  assert.ok(stories.every(id=>list.some(x=>x.id===id)));
  const handle=list.find(x=>x.id===stories[0]).author.handle;
  const play=async width=>{
    const mobile=width<800;
    const context=await browser.newContext({baseURL,ignoreHTTPSErrors:true,storageState:state,
      viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,
      locale:'vi-VN',colorScheme:mobile?'light':'dark',reducedMotion:'no-preference'});
    const p=await context.newPage();
    const press=el=>mobile?el.tap():el.click();
    p.setDefaultTimeout(12000);
    const chip=p.locator('.tm-story-chip[data-story-author="'+handle+'"]');
    const view=p.locator('.tm-story-viewer[open]'),frame=view.locator('.tm-story-frame');
    const see=n=>frame.getByText('Ngày '+n,{exact:true}).waitFor({timeout:18500});
    const jump=async fraction=>{
      const box=await frame.boundingBox();
      const point={x:box.width*fraction,y:box.height*.38};
      return mobile?frame.tap({position:point}):frame.click({position:point});
    };
    try{
      await p.goto('/community');
      await chip.waitFor();
      assert.equal(await chip.count(),1);
      await press(chip);await see(1);
      const meter=frame.locator('.tm-story-meter span');
      assert.equal(await meter.evaluate(e=>getComputedStyle(e).animationDuration),'15s');
      await wait(420);
      await p.screenshot({path:dir+'/view-'+width+'.png'});
      const start=now();
      await jump(.75);await see(2);
      const tap=now()-start;
      assert.ok(tap<4000);
      await jump(.18);await see(1);
      await press(action(view,'Tạm dừng'));
      await wait(350);
      assert.equal(await meter.evaluate(e=>getComputedStyle(e).animationPlayState),'paused');
      await p.keyboard.press('Escape');await view.waitFor({state:'hidden'});
      await press(chip);await see(1);
      const reopened=now();
      await see(2);const auto=now()-reopened;
      assert.ok(auto>=14300&&auto<=17800,'unexpected time '+auto);
      const end=now();
      if(mobile)await jump(.72);
      await view.waitFor({state:'hidden',timeout:18000});
      const close=now()-end;
      assert.ok(mobile?close<2000:close>14300&&close<17700);
      await record({width,tap,auto,close,rewind:true,freshStart:true,pause:true});
    }catch(e){
      await p.screenshot({path:dir+'/fail-'+width+'.png'});
      throw e;
    }finally{await context.close()}
  };
  for(const width of [390,1440])await play(width);
}
