import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {drain} from '../../services/api/src/disc/worker.ts';
const key=()=>randomBytes(10).toString('hex');
export async function relatedTest({db,p,reader,writer,story,report,login,wait,shot,load}){
  process.env.TRIPMATE_DISC_OPERATOR='beta2-demo-ux4';
  const operator=await login(3);
  const id=(await call(writer,'/v1/community',{operationId:key(),kind:'status',body:'Hạ Long, đường đang sửa. Nên đi bộ ra bến lúc 6h và hỏi giá trước khi đi thuyền.',
    experience:{kind:'caution',month:'2025-10',recheckOn:new Date(Date.now()+86400000*10).toISOString().slice(0,10)},
    visibility:'public',placeIds:['ha-long'],mediaIds:[],guideId:null})).id;
  await wait(600);await drain(db,{batch:12});
  const query=(place='ha-long')=>call(reader,'/v1/discovery?session='+key()+'&surface=before&placeId='+place);
  const hasNotice=page=>page.items.some(c=>c.id===id);
  assert(!hasNotice(await query()));
  const route='/v1/discovery/admin';
  const item=(await call(operator,route)).items.find(c=>c.id===id);
  assert(item?.canVerify,JSON.stringify([item?.score,item?.reasons]));
  await call(operator,route+'/review',{id,kind:'post',revision:item.revision,generation:item.generation,category:'recheck',
    action:'verify',reason:'Kiểm tra mẫu trong môi trường thử',until:Date.now()+60000});
  assert(hasNotice(await query()));
  assert(!hasNotice(await query('da-lat')));
  assert(!hasNotice(await load()));
  await p.setViewportSize({width:390,height:844});
  await p.goto('/places/ha-long');
  const panel=p.locator('.tm-place-links');
  const button=text=>panel.getByRole('button',{name:text,exact:true});
  const notice=panel.locator('article').filter({hasText:'đường đang sửa'});
  await button('Lưu ý trước khi đi').click();
  await notice.waitFor();await notice.scrollIntoViewIfNeeded();await shot('notice');
  assert((await notice.innerText()).includes('Hết hạn'));
  await button('Trải nghiệm liên quan').click();
  const link=panel.locator('a[href*="'+story.id+'"]');
  await link.waitFor();
  assert.equal(await panel.locator('a[href="/places/hoi-an"]').count(),0);
  assert.equal(await panel.locator('article').first().locator('a').getAttribute('href'),await link.getAttribute('href'));
  assert.equal(await notice.count(),0);
  await panel.scrollIntoViewIfNeeded();await wait(550);await shot('related');
  assert.equal(await panel.locator('a[href="/places/ha-long"]').count(),0);
  await link.click();
  await p.locator('.tm-place-story').waitFor();
  assert.equal(new URL(p.url()).searchParams.get('post'),story.id);
  report.related={checked:true,geography:true,isolated:true,source:true};
  assert(report.screens.every(x=>!x.overflow));
}
