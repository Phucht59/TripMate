import assert from 'node:assert/strict';
const seven=7*86400000;
// Work on the isolated origin only. Age both copies together so the Firebase session
// keeps its own clock, and verify physical removal as well as the UI.
const inspect=(page,age=false)=>page.evaluate(async age=>{
 const db=await new Promise((ok,fail)=>{
  const open=indexedDB.open('tripmate-posts',1);
  open.onsuccess=()=>ok(open.result);open.onerror=()=>fail(open.error);
 });
 const copy=await new Promise((ok,fail)=>{
  const tx=db.transaction('drafts','readwrite');
  const store=tx.objectStore('drafts'),all=store.getAll();
  let state=null;
  all.onsuccess=()=>{
    const row=all.result.find(x=>x.scope==='main');
    if(!row)return;
    state={ttl:row.expires-Date.now(),images:row.images.length};
    if(age)store.put({...row,expires:Date.now()-1});
  };
  tx.oncomplete=()=>ok(state);tx.onabort=()=>fail(tx.error);
 });
 db.close();
 const key=Object.keys(localStorage).find(k=>k.startsWith('tripmate.post.v1.'));
 const saved=key&&JSON.parse(localStorage.getItem(key));
 if(age&&saved)localStorage.setItem(key,JSON.stringify({...saved,until:Date.now()-1}));
 return {copy,ttl:saved?saved.until-Date.now():null};
},age);
export async function run({p,record,shot,wait,f}){
 const dialog=p.locator('dialog.tm-dialog-composer[open]');
 const btn=name=>p.getByRole('button',{name,exact:true}).last();
 const text=dialog.getByRole('textbox',{name:'Nội dung'});
 const file=dialog.locator('input[type=file]').first();
 const image=dialog.locator('.tm-post-stage img').first();
 const resume=btn('Viết tiếp bản nháp');
 const body='Một sớm ở Đà Lạt, hẹn nhau bên hồ.';
 const save=async()=>{await btn('Lưu nháp').click();await dialog.waitFor({state:'hidden'})};
 const load=async()=>{
   await p.goto('/community');await btn('Chia sẻ ảnh').click();
   await file.setInputFiles('apps/web/public/assets/catalog/da-lat.webp');await text.fill(body);
   await image.waitFor();
 };
 const intact=async()=>{
   assert.equal(await text.inputValue(),body);await image.waitFor();
   await image.evaluate(img=>img.decode());
   assert.ok(await image.evaluate(img=>img.naturalWidth>0));
 };
 const empty=async()=>{
   await btn('Bạn vừa đi đâu?').waitFor();await wait(250);
   assert.equal(await resume.count(),0);
   assert.deepEqual(await inspect(p),{copy:null,ttl:null});
 };
 try{
  await p.setViewportSize({width:390,height:844});await load();
  await btn('Đóng').click();await btn('Viết tiếp').waitFor();
  await shot(p,'leave');await btn('Viết tiếp').click();await intact();
  await p.evaluate(()=>{
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(value,...args){
    if(this.name==='drafts'&&value?.scope==='main'){
      IDBObjectStore.prototype.put=put;
      throw new DOMException('Test capacity reached','QuotaExceededError');
    }
    return put.call(this,value,...args);
   };
  });
  await btn('Lưu nháp').click();await dialog.getByText(/Chưa lưu được trên thiết bị/).waitFor();
  await intact();assert.equal((await inspect(p)).copy,null);await shot(p,'quota');
  await save();await p.reload();await resume.click();await intact();await shot(p,'restored');
  await btn('Đóng').click();await btn('Bỏ bản nháp').click();await dialog.waitFor({state:'hidden'});
  await p.reload();await empty();
  await load();await save();
  const data=await inspect(p,true);
  assert.equal(data.copy.images,1);
  for(const ms of [data.ttl,data.copy.ttl])assert.ok(ms<=seven&&ms>seven-10000);
  await p.reload();await empty();
  await load();await save();
  await p.goto('/settings');await btn('Đăng xuất').click();
  await p.locator('.tm-settings-grid a[href="/auth"]').waitFor();await wait(350);
  assert.deepEqual(await inspect(p),{copy:null,ttl:null});
  await p.goto('/trips');await p.locator('[name=email]').fill(f.accounts[1]);await p.locator('[name=password]').fill(f.password);
  await btn('Đăng nhập').click();await p.waitForURL('**/trips');await wait(400);
  await p.goto('/community');await empty();await btn('Bạn vừa đi đâu?').click();
  assert.equal(await text.inputValue(),'');assert.equal(await image.count(),0);
  await record({id:'TM-026',restoredPhotos:1,quota:'explicit error, draft retained',discarded:true,sevenDays:seven,measured:data,expiredRemoved:true,bothClearedOnLogout:true,otherAccount:'empty'});
 }catch(e){await shot(p,'failure');throw e}
}
