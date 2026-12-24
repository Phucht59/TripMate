import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';

export async function intentTest({db,p,reader,writer,report,shot,wait}){
  const path='/v1/account/discovery';
  const set={...await call(reader,path),personalized:true,prefer:['Đi bộ','Thiên nhiên']};
  await call(reader,path,{...set,operationId:randomBytes(10).toString('hex')},'PUT');
  const choices=await call(reader,path);
  const neutral=await call(writer,path);
  assert.equal(neutral.personalized,false);
  const search=async(tab,term,id,absent)=>{
    const field=tab.locator('.tm-explore-search input[type=search]').first();
    await field.fill(term);
    await tab.locator('[data-result="place-'+id+'"]').first().waitFor({timeout:12000});
    await wait(300);
    assert.equal(await tab.locator('[data-result="place-'+absent+'"]').count(),0);
    return tab.locator('.tm-moment[data-kind=place]').evaluateAll(nodes=>nodes.map(n=>n.dataset.result));
  };
  for(const tab of [p,writer.tab]){
    await tab.setViewportSize({width:390,height:844});
    await tab.goto('/explore');
    await tab.locator('.tm-disc-options').first().waitFor({timeout:15000});
  }
  await p.bringToFront();
  const beach=await search(p,'Phú Quốc','bai-sao','ha-long');
  await shot('island');
  const bay=await search(p,'Hạ Long','ha-long','bai-sao');
  await shot('bay');
  await p.locator('.tm-explore-search input[type=search]').first().fill('');
  await p.locator('.tm-disc-options').first().waitFor();
  await writer.tab.bringToFront();
  const control=await search(writer.tab,'Phú Quốc','bai-sao','ha-long');
  assert.deepEqual(control,beach);
  assert.deepEqual(await call(reader,path),choices);
  assert.deepEqual(await call(writer,path),neutral);
  assert.equal((await db.collectionGroup('settings').where('discExpiry','>',0).limit(1).get()).empty,true);
  report.intent={beach,bay,control,prefer:choices.prefer,controlPersonalized:false,preferencesUnchanged:true,learnedFromQuery:false};
}
