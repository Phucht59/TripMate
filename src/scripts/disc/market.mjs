import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {catalog,placeSchema} from '../../services/api/src/catalog.ts';
import {itemRef,jobRef,isolated} from '../../services/api/src/disc/outbox.ts';
import {analyse} from '../../services/api/src/disc/evidence.ts';
import {processJob} from '../../services/api/src/disc/worker.ts';
import {makePhotoPost,call} from '../m6-pilot.mjs';

const key=()=>randomBytes(10).toString('hex');
const id='test-dong-ba';
const credit={title:'Bún bò Huế - Chợ Đông Ba (2024) - img 01',author:'Chainwit.',license:'CC BY 4.0',
  url:'https://commons.wikimedia.org/wiki/File:B%C3%BAn_b%C3%B2_Hu%E1%BA%BF_-_Ch%E1%BB%A3_%C4%90%C3%B4ng_Ba_(2024)_-_img_01.jpg'};
// An explicitly selected public market, never a point inferred from a photo.
// This catalog entry exists only inside the isolated check process.
const market=placeSchema.parse({id,name:'Chợ Đông Ba',category:'Ẩm thực',destination:'Huế',region:'Miền Trung',
  coordinates:[16.472622,107.588501],coordinatesSource:'https://vi.wikipedia.org/wiki/Ch%E1%BB%A3_%C4%90%C3%B4ng_Ba',
  hours:null,admission:null,checkedAt:null,photoCredit:credit,photo:'/assets/catalog/test-dong-ba.webp'});

export async function marketTest({db,p,reader,writer,model,metrics,wait,shot,report}){
  assert(isolated() && !catalog.has(id));
  const data=await readFile('scripts/disc/fixtures/dong-ba.webp');
  const photo='**/assets/catalog/test-dong-ba*.webp';
  await p.route(photo,r=>r.fulfill({body:data,contentType:'image/webp'}));
  catalog.set(id,market);
  try{
    const info=()=>call(reader,'/v1/places/'+id);
    const before=await info();
    assert.deepEqual(before.coordinates,market.coordinates);
    const body='35k mà ngon hết nước chấm';
    const post=await makePhotoPost(writer,{body,placeIds:[id],files:[[data,'Bún bò Huế · Chainwit. · CC BY 4.0']]});
    const path='/v1/posts/'+post.id;
    const search=destination=>call(reader,'/v1/discovery?'+new URLSearchParams({session:key(),topic:'Ẩm thực',destination}));
    const card=page=>page.items.find(c=>c.kind==='post' && c.id===post.id);
    assert.equal((await call(reader,path)).body,body);
    assert(!card(await search('Huế')));
    for(const text of ['Xin địa chỉ quán','Cho mình hỏi địa chỉ với ạ']){
      await call(reader,path+'/comments',{operationId:key(),body:text,placeIds:[]});
    }
    await wait(650);
    const job=await processJob(db,jobRef(db,'post',post.id).id,{model});
    assert.equal(job.result,'ready');
    const row=(await itemRef(db,'post',post.id).get()).data();
    assert.equal(row.scene,'food');
    // Same frames, different location evidence. The actual pin should
    // add the catalog place and source components, never a visited badge.
    const unpinned=analyse({kind:'post',photos:row.photos,body,places:[],location:'Huế',locked:true});
    assert.equal(unpinned.state,'testing');
    assert(unpinned.q>=55 && unpinned.q<70);
    assert.equal(row.summary.state,'recommended');
    assert(row.summary.q>=70 && row.summary.q<85);
    for(const [term,score] of Object.entries(unpinned.quality)){
      if(term!=='place' && term!=='source')assert.equal(row.summary.quality[term],score);
    }
    assert(row.summary.quality.place>unpinned.quality.place && row.summary.quality.source>unpinned.quality.source);
    assert(!row.summary.featured);
    assert.equal(row.discussion.distinct,1);
    assert.equal(row.discussion.useful,1);
    assert.deepEqual(row.summary.areas,['Huế']);
    assert.equal(row.summary.evidence.prices.length,1);
    const entry=card(await search('Huế'));
    assert(entry && entry.cover===post.mediaIds[0]);
    assert.deepEqual(entry.value.placeIds,[id]);
    assert.equal(entry.value.body,body);
    assert(!entry.value.estimate && !entry.value.sharedVisit);
    assert(!card(await search('Hội An')));
    await p.setViewportSize({width:390,height:844});
    await p.goto('/explore');
    await p.locator('.tm-explore-search input[type=search]').first().fill('Chợ Đông Ba');
    const tile=p.locator('[data-result="post-'+post.id+'"]').first();
    await tile.waitFor({timeout:12000});
    await tile.locator('a[href*="'+post.id+'"]').first().click();
    const story=p.locator('.tm-place-story[data-feed-id="'+post.id+'"]');
    await story.waitFor({timeout:12000});
    assert.equal(await story.locator('.tm-story-copy').innerText(),body);
    const link=p.locator('.tm-story-place a[href="/places/'+id+'"]');
    await link.scrollIntoViewIfNeeded();await wait(400);await shot('hue',p);
    await link.click();
    await p.waitForURL(url=>url.pathname==='/places/'+id && !url.searchParams.has('post'));
    assert.deepEqual(await info(),before);
    assert.equal(metrics.length,1);
    await call(writer,path,{operationId:key(),baseRevision:0,body,visibility:'private'},'PATCH');
    assert(!card(await search('Huế')));
    await call(reader,path,undefined,'GET',404);
    assert(!report.screens[0].overflow);
    report.market={authorPin:id,temporaryCatalog:true,location:'Huế',scene:row.scene,topics:row.summary.topics,
      withoutPin:{score:unpinned.q,state:unpinned.state,parts:unpinned.quality},parts:row.summary.quality,
      state:row.summary.state,score:row.summary.q,model:row.summary.model,questions:2,distinct:row.discussion.distinct,
      useful:row.discussion.useful,priceOnlyInCaption:true,sourceUnchanged:true,noVisit:true,otherCityExcluded:true,
      reachedPin:true,revoked:true,job,metrics};
  }finally{
    catalog.delete(id);
    await p.unroute(photo);
  }
}
