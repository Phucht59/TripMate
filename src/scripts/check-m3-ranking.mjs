import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyRanking({p,c,out,login,wait,go,data}){
  const {db}=getFirebaseAdmin(),capture=process.argv.includes('--capture');
  const watch=p.waitForRequest(r=>r.url().endsWith('/v1/account')&&!!r.headers().authorization);
  await go('/profile');const owner={authorization:(await watch).headers().authorization};
  const read=async(path,headers=owner)=>{
    const response=await p.request.get(path,{headers});assert.equal(response.status(),200,path);return response.json();
  };
  const prefix='0000000000000-000rank',id=i=>prefix+String(i).padStart(2,'0');
  const posts=db.collection('beta2Posts'),actor=db.doc('beta2Accounts/beta2-demo-owner');
  const batch=db.batch(),now=Date.now();
  const people=['companion','ux4','viewer','ux5'];
  const locations=['da-lat','hoi-an','ha-long','son-tra'];
  const stories=[
    'Đi bộ bên hồ lúc bình minh, nhớ chuẩn bị áo khoác để đỡ lạnh.',
    'Ghé phố cổ vào buổi chiều và chờ đến khi đèn lồng lên đèn.',
    'Đứng trên bến nhìn thuyền ra vịnh vào cuối buổi chiều.',
    'Mình thích đoạn đường đón gió men theo bán đảo Sơn Trà.',
  ];
  const experiences=[
    'Đường ven hồ vắng lúc sớm. Nhóm mình hẹn nhau ở một điểm rồi đi bộ.',
    'Có ai đã thử đạp xe dọc bờ hồ vào buổi sáng tháng mười hai chưa?',
    'Mình hay mang theo bình nước và một chiếc áo mưa gọn nhẹ khi đi quanh hồ.',
    'Lần này mình để trống nửa buổi sáng, đủ để ngồi ngắm mặt hồ và uống cà phê.',
    'Đi bộ bên hồ với trẻ nhỏ, mình chia đường thành vài chặng nghỉ ngắn.',
    'Hôm đó cả nhóm đến phố cổ khi trời còn sáng và đi dọc sông Hoài.',
    'Mình thích những ngõ nhỏ ở Hội An vào sáng sớm, khi các hàng quán vừa mở.',
    'Một buổi tối đi bộ dưới đèn lồng ở Hội An cùng bạn cũ.',
    'Nếu chỉ có một ngày ở phố cổ, mọi người sẽ chọn dừng chân ở đâu?',
    'Trời vừa hửng nắng, nhìn từ bến ra vịnh đã thấy núi đá in bóng nước.',
    'Chuyến ra vịnh lần này mình để điện thoại trong túi chống nước.',
    'Mình đi cùng bố mẹ nên dành thêm thời gian nghỉ trước giờ lên tàu.',
    'Nhìn từ boong tàu, mỗi lần qua một đảo đá lại thấy một góc vịnh khác.',
  ];
  for(let i=0;i<84;i++){
    const group=i<5?0:i<9?1:i<13?2:i%3;
    const doc={uid:'beta2-demo-'+people[group],body:experiences[i]??stories[group],kind:'status',visibility:'public',placeIds:[locations[group]],mediaIds:[],guideId:null,createdAt:now-i*60000};
    // A page of posts opting out of Explore must remain available in
    // Community, subject to ordinary visibility, block and hide rules.
    if(i<13)doc.distribute=false;
    if(i===13)doc.withdrawn=true;
    if(i===14)doc.visibility='private';
    if(i===15)doc.uid='beta2-demo-ux5';
    if(i===16)Object.assign(doc,{kind:'trip',guideId:'missing-guide'});
    if(i===17)Object.assign(doc,{kind:'photo',mediaIds:['missing-asset']});
    if(i===18)doc.body=' ';
    batch.set(posts.doc(id(i)),doc);
  }
  batch.set(actor.collection('blocks').doc('beta2-demo-ux5'),{since:now});
  batch.set(actor.collection('hiddenPosts').doc(id(19)),{since:now,version:'abcdefghijklmnopqrst'});
  batch.set(actor.collection('following').doc('beta2-demo-companion'),{since:now});
  for(const place of locations)batch.delete(actor.collection('saved').doc(place));
  batch.set(actor.collection('saved').doc('ha-long'),{kind:'place',id:'ha-long',collectionId:'default'});
  await batch.commit();
  const feed='/v1/community?mode=for-you',page=await read(feed);
  const digest=items=>items.filter(row=>row.id.startsWith(prefix)).map(row=>({id:Number(row.id.slice(-2)),handle:row.author.handle,place:row.placeIds[0],hint:row.feedHint}));
  const short=digest(page.items);
  const repeats=rows=>rows.slice(1).filter((row,i)=>rows[i].handle===row.handle).length;
  const top=short.filter(row=>row.id<13);
  const stats={eligible:short,adjacentRepeats:repeats(short),placesInFirstFive:new Set(short.slice(0,5).map(r=>r.place)).size};
  await go('/community?feed=for-you');await p.locator('.tm-post[data-feed-id^="'+prefix+'"]').first().waitFor();
  for(const width of [1440,1280,768,390,350]){
    await p.setViewportSize({width,height:width>1000?900:844});await p.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(480);
    await p.screenshot({path:out+(capture?'first':'after')+'-'+width+'.png'});
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    data.metrics.push({width,overflow});assert(overflow<2);
  }
  if(capture){await writeFile(out+'before.json',JSON.stringify(stats,null,2));return;}
  const legacy=process.env.TRIPMATE_COMMUNITY_RANKING==='off';
  const width=legacy?20:24;
  assert.equal(short.length,width-7);assert.equal(top.length,13);assert.equal(stats.adjacentRepeats,0);
  assert.equal(page.nextCursor,id(width-1));
  assert(!short.some(r=>r.id>=13 && r.id<=19));
  assert.equal(stats.placesInFirstFive,3);assert.equal(top[0].place,'ha-long');assert.equal(top[0].hint,'saved');
  const again=await read(feed);
  assert.deepEqual(digest(again.items),short);
  const page2=await read(feed+'&cursor='+page.nextCursor);
  assert.equal(digest(page2.items).length,width);
  assert.equal(page2.nextCursor,id(2*width-1));
  const restored=await read(feed+'&restore=1');
  const ordered=[...page.items,...page2.items].map(row=>row.id);
  assert.deepEqual(restored.items.map(row=>row.id),ordered);assert.equal(new Set(ordered).size,ordered.length);
  const following=await read('/v1/community?mode=following');
  assert(following.items.length>0 && !following.items.some(row=>row.feedHint));
  const profile=await read('/v1/community?handle=demo-companion');
  assert(!profile.items.some(row=>row.feedHint));
  const starter=await login(3);
  const alternate=await read(feed,starter.headers);
  assert(!alternate.items.some(row=>row.feedHint==='saved' && row.placeIds.includes('ha-long')));
  const guest=await read(feed,{});assert(!guest.items.some(row=>row.feedHint==='saved'));
  if(!legacy){
    assert.equal(guest.items.length,8);
    assert.equal(guest.nextCursor,id(7));
    const guest2=await read(feed+'&cursor='+guest.nextCursor,{});
    const guestRestore=await read(feed+'&restore=1',{});
    assert.deepEqual(guestRestore.items.map(row=>row.id),[...guest.items,...guest2.items].map(row=>row.id));
    assert.equal(guestRestore.nextCursor,guest2.nextCursor);
  }
  const selectedId=id(short[0].id);
  const card=p.locator('.tm-post[data-feed-id="'+selectedId+'"]');
  const menu=()=>card.getByLabel('Tùy chọn bài viết',{exact:true}).click();
  await menu();await card.getByText('Vì sao có bài này?').click();
  const why=p.locator('dialog[open]').filter({hasText:'Bài viết nhắc đến một địa điểm bạn đã lưu.'});
  await why.waitFor();await wait(300);await p.screenshot({path:out+'why.png'});await p.keyboard.press('Escape');
  await menu();await card.getByText('Không quan tâm',{exact:false}).click();
  await p.locator('.tm-hidden-feed').waitFor();await wait(300);
  assert(!(await read(feed)).items.some(row=>row.id===selectedId));
  assert((await read('/v1/community?handle=demo-viewer')).items.some(row=>row.id===selectedId));
  await p.locator('.tm-hidden-feed button').click();
  await card.waitFor();assert((await read(feed)).items.some(row=>row.id===selectedId));
  c.ranking={...stats,withdrawnHiddenPrivateBlockedInvalidRemoved:true,disjointPages:true,restore:true,guestUnpersonalized:true,followingUnchanged:true,hideUndo:true};
}
