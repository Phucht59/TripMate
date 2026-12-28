import assert from 'node:assert/strict';
import {ownerOf} from './trip-fixture.mjs';
import {call} from '../m6-pilot.mjs';

export async function checkVenues({p,shot,record,baseURL},width){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const owner=await ownerOf(p);
  const details=await call(owner,'/v1/places/da-lat');
  const note=details.notes.find(row=>row.id==='ca-phe');
  assert.deepEqual(note.venues,[{name:'Cà phê Tùng',placeId:'vn-ca-phe-tung'},{name:'Là Việt',noteId:'la-viet'}]);
  const multi='/places/da-lat?note=ca-phe';
  const choices=p.locator('.tm-note-detail .tm-venue-choices');
  await p.goto(multi);
  const one=choices.getByRole('link',{name:'Cà phê Tùng'});
  await one.waitFor();
  assert.equal(await one.getAttribute('href'),'/places/vn-ca-phe-tung');
  await one.scrollIntoViewIfNeeded();
  await shot(p,'dalat-cafes-'+width);
  await one.click();
  await p.getByRole('heading',{level:1,name:'Cà phê Tùng',exact:true}).waitFor();
  await p.goBack();
  await choices.getByRole('link',{name:/Là Việt/}).click();
  await p.waitForURL(url=>url.searchParams.get('note')==='la-viet');
  await p.locator('.tm-note-detail h3').filter({hasText:'Là Việt Coffee'}).waitFor();
  await choices.getByText('Chưa có ghim riêng',{exact:true}).waitFor();
  assert.equal(await choices.locator('a').count(),0);
  assert.equal(await p.locator('.tm-note-detail [href*="directions"]').count(),0);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await shot(p,'dalat-coffee-unpinned-'+width);
  await record({id:'A15',width,options:2,canonical:true,areaUsedAsPin:false,articlePreserved:true});
}

export async function checkNear({p,record,shot},width){
  await p.context().grantPermissions([],{origin:'https://127.0.0.1:4173'});
  const probe=await p.context().newPage();
  await probe.setViewportSize(p.viewportSize());
  await probe.addInitScript(()=>{
    window.locationRequests=0;
    for(const method of ['getCurrentPosition','watchPosition']){
      const original=navigator.geolocation[method].bind(navigator.geolocation);
      navigator.geolocation[method]=(...args)=>{window.locationRequests++;return original(...args)};
    }
  });
  try{
    p=probe;
    await p.goto('/explore');
    await p.locator('.tm-moment').first().waitFor();
    const field=p.locator('.tm-explore-search input[type=search]').first();
    const anchor='Dalat Palace Heritage Hotel';
    const term='cà phê gần '+anchor;
    const wait=p.waitForResponse(r=>{
      const url=new URL(r.url());
      return url.pathname==='/v1/places' && url.searchParams.get('query')===term;
    });
    await field.fill(term);
    const {items}=await (await wait).json();
    assert(items.length>=2);
    for(const item of items){
      assert.equal(item.destination,'Đà Lạt');
      assert.equal(item.category,'Cà phê');
      assert.match(item.lead,/Dalat Palace Heritage Hotel.*theo đường thẳng/i);
      await p.locator('.tm-moment[data-result="place-'+item.id+'"]').first().waitFor();
    }
    assert.equal(await p.evaluate(async()=>(await navigator.permissions.query({name:'geolocation'})).state),'denied');
    await shot(p,'dalat-near-'+width);
    assert.equal(await p.evaluate(()=>window.locationRequests),0);
    await record({id:'C09',width,anchor,permission:'denied',places:items.length,straightLine:true,locationRequests:0});
  }finally{
    await probe.context().clearPermissions();
    await probe.close();
  }
}
