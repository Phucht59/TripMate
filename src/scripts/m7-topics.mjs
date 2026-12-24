import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,shot,login,report}){
  const {db}=(await import('../services/api/lib/firebase-admin.mjs')).getFirebaseAdmin();
  const place='hai-cafe',batch=db.batch();
  const local=await login(1);
  for(const body of ['Gửi xe ở đâu gần nhất?','Giá vé và đồ uống thế nào?','Tầm mấy giờ mở cửa?']){
    await call(local,'/v1/community',{operationId:key(),kind:'status',body,purpose:'question',visibility:'public',placeIds:[place],mediaIds:[],guideId:null});
  }
  for(let i=0;i<21;i++){
    const uid='reader-topic-'+i,publicId=createHash('sha256').update(JSON.stringify([uid,place])).digest('hex').slice(0,32);
    batch.create(db.doc('members/'+uid),{enabled:true});
    batch.create(db.doc('beta2Accounts/'+uid),{handle:uid,displayName:'Bạn đọc '+(i+1)});
    const text=['Có chỗ gửi xe ở gần đó.','Giá cả vừa phải.','Buổi sáng quán đỡ đông.'][i%3];
    batch.create(db.doc('beta2PlaceReviews/'+place+'/entries/'+uid),{text,stars:3+i%3,publicId,updatedAt:Date.now()-(20-i)*86400000});
  }
  await batch.commit();
  await p.setViewportSize({width:390,height:844});
  await p.goto('/places/'+place);
  const r=p.locator('#reviews'),q=p.locator('#questions');
  const btn=(scope,name)=>scope.getByRole('button',{name,exact:true});
  const cards=r.locator('.tm-place-review'),summary=r.locator('.tm-rating-summary');
  await btn(r,'Xem tất cả đánh giá').waitFor();
  assert.equal(await summary.count(),0);assert.equal(await cards.count(),2);
  await r.scrollIntoViewIfNeeded();await shot('sample');
  await btn(r,'Xem tất cả đánh giá').click();
  assert.equal(await cards.count(),20);await btn(r,'Tải thêm').click();
  await summary.waitFor();assert.match(await summary.innerText(),/4\/5.*21/);
  await btn(r,'Chi phí').click();await btn(r,'Xem tất cả đánh giá').click();
  assert.equal(await cards.count(),7);
  assert((await cards.allTextContents()).every(text=>text.includes('Giá cả')));
  const times=await cards.locator('time').evaluateAll(nodes=>nodes.map(node=>Date.parse(node.dateTime)));
  assert.deepEqual(times,times.slice().sort((a,b)=>b-a));
  await r.locator('h2').evaluate(el=>el.scrollIntoView({block:'center'}));await shot('filtered');
  await btn(q,'Đi lại').click();
  assert.equal(await q.locator('.tm-story-teaser').count(),1);
  const link=q.locator('.tm-story-excerpt');
  assert.match(await link.innerText(),/Gửi xe/);
  await shot('question');await link.click();await p.waitForURL(/post=/);await p.goBack();
  await summary.waitFor();await q.locator('.tm-story-excerpt').waitFor();
  assert.equal(await cards.count(),7);assert.equal(await q.locator('.tm-story-teaser').count(),1);
  assert.equal(await btn(q,'Đi lại').getAttribute('aria-pressed'),'true');
  await p.setViewportSize({width:320,height:760});
  await q.locator('h2').evaluate(el=>el.scrollIntoView({block:'center'}));await shot('return');
  report.scope={first:20,full:21,mean:4,filtered:7,question:1};
  assert(report.screens.every(s=>s.overflow===0));
}
