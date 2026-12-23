// Two near-limit synthetic documents. No external storage or user records.
import {chromium} from 'playwright-core';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

export async function checkSize({baseURL,f,out}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert(usesFirebaseEmulators());
  const {db}=getFirebaseAdmin();
  const rows=[],errors=[];
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const page=await browser.newPage({baseURL,ignoreHTTPSErrors:true,serviceWorkers:'block',locale:'vi-VN'});
  page.setDefaultTimeout(12000);
  try{
    await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    page.on('pageerror',e=>errors.push(e.name));
    await page.goto('/trips');
    await page.locator('[name=email]').fill(f.accounts[0]);
    await page.locator('[name=password]').fill(f.password);
    const auth=page.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    const headers={authorization:(await auth).headers().authorization};
    await page.waitForURL('**/trips');
    for(const [scope,width,height] of [['private',390,844],['plan',1440,900]]){
      const mine=scope==='private';
      const row={scope,width,height};
      rows.push(row);
      const created=await page.request.post('/v1/trips',{headers,data:{
        operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),title:'Ghi chú cuối chuyến',
        destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-26',endDate:'2026-12-27',savedPlaceIds:[],
      }});
      assert.equal(created.status(),200);
      const {id}=await created.json();
      const trip=db.doc('beta2Trips/'+id);
      const uid=(await trip.get()).get('ownerUid');
      const personal=trip.collection('private').doc(uid);
      const plan=trip.collection('plans').doc('current');
      const projection=trip.collection('projections').doc('current');
      const entries=Array.from({length:mine?174:171},(_,i)=>({
        id:'stop'+String(i).padStart(3,'0'),date:'2026-12-27',dayIndex:null,time:null,placeId:null,title:'Đi',
      }));
      const note='ộ'.repeat(mine?1996:1999);
      const batch=db.batch();
      batch.update(projection,{activities:entries});
      batch.update(plan,{activities:entries.map(e=>({...e,sharedNote:mine?'':note}))});
      if(mine)batch.create(personal,{ownerUid:uid,reminders:[],visited:[],
        stopNotes:Object.fromEntries(entries.map(e=>[e.id,note]))});
      await batch.commit();
      const versions=async()=> (await db.getAll(trip,personal,plan,projection)).map(s=>s.updateTime);
      const initial=await versions();
      console.log(scope,'seeded');
      await page.setViewportSize({width,height});
      await page.goto('/trips/'+id+'/planner');
      const form=page.locator('form.tm-activity-note');
      await page.locator('.tm-add-day-stop:visible').first().click();
      await form.locator('.tm-writing-title input').fill('Bữa sáng');
      await form.locator('input[type=time]').fill('07:30');
      await form.locator('details.tm-stop-field summary').filter({hasText:'Ghi chú'}).click();
      if(mine)await form.getByRole('button',{name:'Chỉ mình tôi',exact:true}).click();
      const field=form.getByRole('textbox',{name:mine?'Chỉ mình tôi':'Ghi chú chung',exact:true});
      const long='ộ'.repeat(2000);
      await field.fill(long);
      const submit=async()=>{
        const response=page.waitForResponse(r=>r.url().endsWith('/v1/trips/'+id+'/apply')&&r.request().method()==='POST');
        await page.getByRole('button',{name:'Thêm vào lịch',exact:true}).click();
        return await response;
      };
      const rejected=await submit();
      row.status=rejected.status();
      row.code=(await rejected.json()).code;
      console.log(scope,row.status,row.code);
      assert.equal(row.status,422);
      assert.equal(row.code,scope+'-size-limit');
      const alert=form.getByRole('alert');
      await alert.waitFor();
      await page.waitForTimeout(300);
      row.message=await alert.innerText();
      assert.match(row.message,mine?/ghi chú riêng/:/ghi chú chung/);
      row.draft=(await field.inputValue())===long;
      assert(row.draft);
      assert.deepEqual(await versions(),initial);
      row.unchanged=true;
      row.visible=await alert.evaluate(n=>{
        const r=n.getBoundingClientRect();
        return r.top>=0 && r.bottom<=innerHeight && n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      });
      row.hover=[];
      for(const colorScheme of ['light','dark']){
        await page.emulateMedia({colorScheme});
        const button=page.getByRole('button',{name:'Thêm vào lịch',exact:true});
        await button.hover();
        await page.waitForTimeout(400);
        const colors=await button.evaluate(n=>{
          const style=getComputedStyle(n);
          const lightness=rgb=>{
            const [r,g,b]=rgb.match(/\d+/g).map(n=>n/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
            return .05+.2126*r+.7152*g+.0722*b;
          };
          const fg=lightness(style.color),bg=lightness(style.backgroundColor);
          return {theme:document.documentElement.dataset.theme,ink:style.color,background:style.backgroundColor,
            ratio:Math.round(1000*Math.max(fg/bg,bg/fg))/1000};
        });
        console.log(scope,colorScheme,JSON.stringify(colors));
        row.hover.push(colors);
        await page.screenshot({path:out+scope+(colorScheme==='dark'?'-dark':'')+'.png'});
        assert.equal(colors.theme,colorScheme);
        assert.equal(colors.background,colorScheme==='light'?'rgb(179, 51, 20)':'rgb(255, 154, 123)');
        assert(colors.ratio>=4.5);
      }
      await page.emulateMedia({colorScheme:'light'});
      const short='Gặp nhau bên hồ';
      await field.fill(short);
      const ok=await submit();
      assert.equal(ok.status(),200);
      await form.waitFor({state:'hidden'});
      const doc=(await plan.get()).data();
      row.revision=doc.revision;
      row.entries=doc.activities.length;
      assert.equal(row.entries,entries.length+1);
      assert.equal(row.revision,2);
      const saved=doc.activities.find(e=>e.title==='Bữa sáng');
      assert.equal(saved.sharedNote,mine?'':short);
      if(mine)assert.equal((await personal.get()).data().stopNotes[saved.id],short);
      assert(!JSON.stringify((await projection.get()).data()).includes(short));
      await page.reload();
      await page.locator('.tm-plan-node').filter({hasText:'Bữa sáng'}).first().waitFor();
      row.reloaded=true;
    }
    assert.deepEqual(errors,[]);
    assert(rows.every(r=>r.visible));
  }catch(e){
    console.log(e.message.slice(0,220),e.stack?.split('\n').find(l=>l.includes('check-m5-size'))?.split(':').slice(-2).join(':'));
    await page.screenshot({path:out+'failure.png'}).catch(()=>{});
    throw e;
  }finally{
    await browser.close();
    await writeFile(out+'result.json',JSON.stringify({rows,errors},null,2)+'\n');
  }
}
