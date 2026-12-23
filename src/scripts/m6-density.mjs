import assert from 'node:assert/strict';
import {installMeter,measurePage} from './m6-meter.mjs';
import sharp from 'sharp';
import {makePhotoPost,pilot,call} from './m6-pilot.mjs';

// Locally generated test patterns, never catalog photography. Distinct pixels and tickets.
async function sample(i){
  const [w,h]=i%2?[400,240]:[240,400];
  const svg='<svg width="'+w+'" height="'+h+'" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="hsl('+((i*23)%360)+',45%,25%)"/><circle cx="'+(i+60)+'" cy="'+(h-25)+'" r="88" fill="white" opacity=".16"/><text x="50%" y="50%" text-anchor="middle" font-family="Arial" font-size="29" fill="white">QA · '+i+'</text></svg>';
  return [await sharp(Buffer.from(svg)).webp().toBuffer(),'Ảnh kiểm thử '+i];
}
export async function testDensity({p,login,shot,metrics,wait}){
  const {writer,reader}=await pilot({p,login});
  const meter=installMeter();
  const baseline=process.env.TRIPMATE_M6_BASELINE==='1';
  const targets=['/places/ha-long','/places/hoa-lo'];
  const open=async(path,name)=>{
    const start=metrics.requests.length;
    const sdk=meter.start();
    const timer=Date.now();await p.goto(path);await p.locator(baseline?'.tm-place-hero img':'.tm-photo-launch img').waitFor();
    const heroMs=Date.now()-timer;
    await p.locator(baseline?'.tm-place-page .tm-page-tabs':'#questions').waitFor();
    await wait(520);
    await shot(name);
    const {chapters,overflow}=metrics.screens.at(-1);
    assert.equal(overflow,0);
    const media=metrics.requests.slice(start).filter(([url])=>url.includes('/media/')).length;
    const count=await p.locator(baseline?'.tm-place-post-grid > *':'#stories .tm-story-teaser').count();
    if(!baseline)assert(count<=3 && media<=2);
    meter.end();
    metrics.density[name]={count,media,y:chapters[1],sdk,heroMs,...await measurePage(p)};
  };
  metrics.density={};
  for(const width of [390,1440]){
    await p.setViewportSize({width,height:width===390?844:900});
    await p.goto('/explore');
    await p.getByRole('button',{name:'Địa điểm',exact:true}).first().click();
    await p.locator('.tm-explore-search input').fill('ha long');
    await p.locator('.tm-moments a[href="/places/ha-long"]').first().waitFor();await wait(750);
    await shot('one-'+width);
    await open(targets[1],'sparse-'+width);
    await open(targets[0],'medium-'+width);
  }
  const actors=[await login(3),await login(4),writer];
  const created=[];
  for(const [i,actor] of actors.slice(0,2).entries()){
    await call(actor,'/v1/places/ha-long/review',{baseUpdatedAt:null,stars:i+2,text:'[QA] Đánh giá thử '+(i+1)+' · Cần thêm thời gian để hỏi kỹ tuyến tàu.',visitLength:'2to4h'},'PUT',200);
  }
  for(let i=0;i<21;i++){
    const files=await Promise.all(Array.from({length:5},(_,j)=>sample(5*i+j+1)));
    created.push(await makePhotoPost(actors[i%3],{body:'[QA] Kiểm tra ảnh dọc và ngang, lượt '+(i+1)+'\nBộ ảnh thử nghiệm cho chuyến đi trên vịnh.',files,placeIds:['ha-long']}));
    if(i%5===0)console.log('QA media',created.length*5);
  }
  assert.equal(new Set(created.flatMap(post=>post.mediaIds)).size,105);
  for(const width of [1440,390]){
    await p.setViewportSize({width,height:width===390?844:900});
    await open(targets[0],'dense-'+width);
    if(!baseline)await p.locator('#questions .tm-story-teaser').filter({hasText:/chọn tuyến có chèo kayak/}).waitFor();
    for(const [name,label] of [['guides','Cẩm nang'],['reviews','Đánh giá'],['experiences',null]]){
      const el=p.locator(baseline?'.tm-place-page .tm-page-tabs':(name==='guides'?'#guide':'#'+name));
      if(baseline && label)await el.getByRole('button',{name:label,exact:true}).click();
      await el.evaluate(e=>e.scrollIntoView({block:'start'}));
      if(baseline && !label)await p.evaluate(()=>scrollBy(0,-480));
      await wait(420);await shot(name+'-'+width);
    }
    if(!baseline)assert(Math.abs(metrics.density['dense-'+width].y-metrics.density['medium-'+width].y)<=2);
  }
  if(baseline){meter.close();return}
  await p.locator('#stories a[href*="chapter=stories"]').click();
  await p.locator('#stories .tm-result-next button').first().click();
  await p.locator('#stories .tm-story-frame').nth(104).waitFor({state:'attached'});
  await p.locator('#stories button.tm-chip').click();
  const urls=await p.locator('#stories .tm-story-frame').evaluateAll(links=>links.map(link=>link.href));
  assert.equal(new Set(urls).size,urls.length);
  const included=created.flatMap(post=>post.mediaIds).filter(id=>urls.some(url=>new URL(url).searchParams.get('photo')===id));
  assert.equal(included.length,105);
  metrics.density.selected=included.length;
  await shot('expanded');
  const link=p.locator('#stories .tm-story-frame').nth(102);
  await link.scrollIntoViewIfNeeded();await wait(350);
  const offset=(await link.boundingBox()).y;
  const ref=new URL(await link.getAttribute('href'),p.url());
  await link.click();
  await p.locator('.tm-place-story figure img').waitFor();
  assert.equal(p.url(),ref.href);
  await shot('from-grid');
  await p.goBack();
  await link.waitFor();await wait(500);
  const returned=(await link.boundingBox()).y;
  metrics.density.restore={offset,returned};
  await shot('returned');
  assert(Math.abs(offset-returned)<12);
  const last=created.at(-1);
  await call(actors[20%3],'/v1/posts/'+last.id,undefined,'DELETE');
  await call(reader,'/v1/posts/'+last.id+'/media/'+last.mediaIds[0],undefined,'GET',404);
  await p.reload();await p.locator('#stories .tm-story-frame').first().waitFor();
  assert.equal(await p.locator('#stories [data-feed-id="'+last.id+'"]').count(),0);
  await shot('removed');
  meter.close();
  console.log('Density verified',JSON.stringify(metrics.density));
}
