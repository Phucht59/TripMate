import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {portraits,clouds,noodles} from './examples.mjs';
import {call,makePhotoPost} from '../m6-pilot.mjs';
import {itemRef,jobRef} from '../../services/api/src/disc/outbox.ts';
import {processJob} from '../../services/api/src/disc/worker.ts';
const key=()=>randomBytes(10).toString('hex');

export async function compositionTest({db,reader,writer,login,model,load,report,wait,p,shot}){
  const has=(page,id)=>page.items.some(c=>c.id===id);
  const reply=(id,body)=>call(reader,'/v1/posts/'+id+'/comments',{operationId:key(),body,placeIds:[]});
  const recommendations=(topic,destination)=>call(reader,'/v1/discovery?'+new URLSearchParams({session:key(),topic,...(destination?{destination}:{})}));
  const search=term=>call(reader,'/v1/community?mode=discovery&query='+encodeURIComponent(term));
  const analyse=async id=>{
    await wait(600);
    const result=await processJob(db,jobRef(db,'post',id).id,{model});
    assert.equal(result.result,'ready');
    const record=(await itemRef(db,'post',id).get()).data();
    return {state:record.summary.state,q:record.summary.q,scenes:record.photos.map(p=>p.semantic?.scene),
      topics:record.summary.topics,areas:record.summary.areas,discussion:record.discussion};
  };
  const album=await portraits(writer);
  await db.doc('beta2Posts/'+album.id).update({heartCount:500});
  for(const text of ['Em đẹp','Đẹp quá','Xin info bạn nữ'])await reply(album.id,text);
  const personal=await analyse(album.id);
  assert.deepEqual(personal.scenes,Array(5).fill('portrait'));
  assert.equal(personal.state,'community_only');
  assert.equal(personal.discussion.useful,0);
  assert(!has(await load(),album.id));
  assert(!has(await search('Đà Lạt'),album.id));
  assert(has(await call(reader,'/v1/community'),album.id));
  const linked=await call(reader,'/v1/posts/'+album.id);
  assert.equal(linked.heartCount,500);
  assert.deepEqual(linked.mediaIds,album.mediaIds);
  const ridge=await clouds(writer);
  const mountain=await analyse(ridge.id);
  assert.deepEqual(mountain.scenes,['scenic-person']);
  assert(has(await recommendations('Thiên nhiên'),ridge.id));
  assert(!JSON.stringify(mountain).includes('couple'));
  const food=await noodles(writer);
  await reply(food.id,'Xin địa chỉ quán');
  const dish=await analyse(food.id);
  assert.deepEqual(dish.scenes,['food']);
  assert.deepEqual(dish.areas,['Huế']);
  assert.equal(dish.discussion.useful,1);
  assert(has(await recommendations('Ẩm thực','Huế'),food.id));
  assert(!has(await recommendations('Ẩm thực','Đà Lạt'),food.id));
  const original=await call(reader,'/v1/posts/'+food.id);
  assert.deepEqual(original.placeIds,[]);
  assert.equal(original.sharedVisit,undefined);
  assert.equal(original.estimate,undefined);
  assert.equal(original.body,'35k mà ngon hết nước chấm');
  assert(has(await search('Huế'),food.id),'food omitted from text search');
  assert(has(await search('Tà Xùa'),ridge.id),'scene omitted from text search');
  await p.setViewportSize({width:390,height:844});
  await p.goto('/explore');
  const field=p.locator('.tm-explore-search input[type=search]').first();
  for(const [term,id,other,name] of [['Huế',food.id,ridge.id,'hue'],['Tà Xùa',ridge.id,food.id,'mountain']]){
    await field.fill(term);
    const tile=p.locator('[data-result="post-'+id+'"]').first();
    await tile.waitFor({timeout:12000});
    await tile.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await tile.locator('img').first().waitFor();
    assert.equal(await p.locator('[data-result="post-'+other+'"]').count(),0);
    await wait(550);await shot(name);
  }
  // The Hue catalog has no matching eatery. Use a second, independent
  // author and an existing market pin instead of assigning an invented POI.
  const placeId='hoi-an-cho';
  const facts=()=>call(reader,'/v1/places/'+placeId);
  const before=await facts();
  const marketAuthor=await login(2);
  const pinned=await makePhotoPost(marketAuthor,{body:original.body,placeIds:[placeId],
    files:[['m6-cao-lau','Cao lầu Hội An · Dragfyre · CC BY-SA 3.0']]});
  await reply(pinned.id,'Xin địa chỉ quán');
  const market=await analyse(pinned.id);
  console.log('Food test',market);
  assert.deepEqual(market.scenes,['food']);
  assert.deepEqual(market.areas,['Hội An']);
  assert.equal(market.discussion.useful,1);
  const page=await recommendations('Ẩm thực','Hội An');
  const card=page.items.find(i=>i.id===pinned.id)?.value;
  assert(card && !has(page,food.id));
  assert.deepEqual(card.placeIds,[placeId]);
  assert.deepEqual(card.placeHints.map(h=>h.id),[placeId]);
  assert.equal(card.body,original.body);
  assert.equal(card.estimate,undefined);
  assert.equal(card.sharedVisit,undefined);
  const hue=await recommendations('Ẩm thực','Huế');
  assert(has(hue,food.id) && !has(hue,pinned.id));
  const both=await recommendations('Ẩm thực');
  assert(has(both,food.id) && has(both,pinned.id),'different meals with the same short caption should coexist');
  await field.fill('Chợ Hội An');
  const result=p.locator('[data-result="post-'+pinned.id+'"]').first();
  await result.waitFor({timeout:12000});
  await result.locator('a[href*="'+pinned.id+'"]').first().click({timeout:5000});
  const story=p.locator('.tm-place-story[data-feed-id="'+pinned.id+'"]');
  await story.waitFor({timeout:10000});
  assert.equal(await story.locator('.tm-story-copy').innerText(),original.body);
  const stop=p.locator('.tm-story-place a[href="/places/'+placeId+'"]');
  await stop.waitFor({timeout:5000});
  await stop.scrollIntoViewIfNeeded();await wait(450);await shot('market');
  await stop.click();
  await p.waitForURL(url=>url.pathname==='/places/'+placeId && !url.searchParams.has('post'),{timeout:6000});
  assert.deepEqual(await facts(),before);
  assert(!JSON.stringify(before).includes('35k'));
  report.pinned={market,placeId,source:'author',sameCaptionDistinctPhotos:true,priceInBody:true,placeUnchanged:true,
    authorVisitNotInferred:true,isolatedDestinations:true,openedFromSearch:true};
  report.composition={personal,mountain,dish,syntheticHearts:500,syntheticPortraits:5,
    communityPreserved:true,noAutomaticPin:true,priceOnlyInText:true,search:true};
}
