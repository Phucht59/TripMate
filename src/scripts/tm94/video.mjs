import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
import {call,makePhotoPost} from '../m6-pilot.mjs';
import {ownerOf} from './trip-fixture.mjs';
export async function run({p,browser,dir,shot,login,record,wait,baseURL}){
 const owner=await ownerOf(p),author=await login(1);
 await call(owner,'/v1/profiles/demo-companion/follow',{enabled:true},'PUT');
 const post=await makePhotoPost(author,{body:'Buổi sớm trên vịnh.',files:[['m6-boat','Cửa Vạn · David Stanley · CC BY 4.0']],placeIds:['ha-long']});
 await call(owner,'/v1/saved/place/vn-bao-tang-quang-ninh',{enabled:true},'PUT');
 await author.tab.context().close();
 const storageState=await p.context().storageState({indexedDB:true});
 async function capture(name,viewport,run){
  const ctx=await browser.newContext({baseURL,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',storageState,ignoreHTTPSErrors:true,
   viewport,recordVideo:{dir,size:viewport}});
  const tab=await ctx.newPage(),video=tab.video(),start=Date.now();tab.setDefaultTimeout(8500);
  const pause=()=>wait(760),button=name=>tab.getByRole('button',{name,exact:true}).first();
  try{
   await run({tab,button,pause});
   await wait(750);
  }catch(e){await shot(tab,'failure-'+name);throw e}finally{await ctx.close()}
  const filename=dir+'/'+name+'.webm';await video.saveAs(filename);await video.delete();
  const bytes=(await stat(filename)).size;assert.ok(bytes>15000);await record({name,viewport,bytes,ms:Date.now()-start});
 }
 await capture('create-photo',{width:1280,height:720},async({tab,pause})=>{
  await tab.goto('/community?feed=following');
  const photo=tab.locator('[data-feed-id="'+post.id+'"] .tm-photo-story a').first();
  await photo.waitFor();await pause();
  await tab.locator('[data-create-trigger]:visible').click();await tab.locator('#tm-create-actions:not([inert])').waitFor();await pause();
  await tab.keyboard.press('Escape');await pause();await photo.click();
  await tab.locator('.tm-detail-photo img').first().waitFor();await pause();await tab.keyboard.press('Escape');await pause();
  await tab.locator('.tm-topbar nav a[href="/explore"]').click();await tab.locator('.tm-moment').first().waitFor();await pause();
 });
 await capture('undo',{width:390,height:844},async({tab,pause,button})=>{
  await tab.goto('/saved');
  const row=tab.locator('.tm-library-item').filter({hasText:'Bảo tàng Quảng Ninh'});
  await row.waitFor();await pause();await row.locator('summary').click();await pause();
  await row.getByRole('button',{name:'Bỏ lưu',exact:true}).click();const undo=button('Đã bỏ lưu · Hoàn tác');
  await undo.waitFor();await pause();await undo.click();await row.waitFor();await pause();
 });
 await capture('map-retry',{width:1280,height:720},async({tab,pause,button})=>{
  await tab.route('**/assets/catalog/vn-map.json',r=>r.fulfill({status:503,body:''}),{times:1});
  await tab.goto('/explore');await tab.locator('.tm-moment').first().waitFor();await pause();
  await tab.locator('.tm-explore-search input').first().pressSequentially('ha long',{delay:100});await pause();
  await button('Xem bản đồ').click();const warning=tab.locator('.tm-atlas').getByRole('alert');
  await warning.waitFor();await pause();await button('Tải lại bản đồ').click();
  await warning.waitFor({state:'hidden'});await pause();await button('Phóng to').click();await pause();
 });
}
