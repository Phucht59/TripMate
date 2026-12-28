import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {newPlan,ownerOf} from './trip-fixture.mjs';

export async function checkDraft({p,record,baseURL,shot},width){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(new URL(p.url()).origin,baseURL);
  const owner=await ownerOf(p);
  const a=await newPlan(owner,{title:'Hồ buổi sớm'});
  const b=await newPlan(owner,{title:'Quán chiều'});
  const sheet=p.locator('.tm-dialog-expense');
  const button=(node,name)=>node.getByRole('button',{name,exact:true}).first();
  const open=async trip=>{
    await p.locator('a[href="/trips/'+trip.id+'/planner"]').first().click();
    await p.locator('a[href="/trips/'+trip.id+'/expenses"]').first().click();
    await button(p,'Ghi nhanh chi phí').click();
    await sheet.waitFor();
  };
  const leave=async()=>{
    await p.goBack();
    if(new URL(p.url()).pathname.endsWith('/planner'))await p.goBack();
    await p.waitForURL(url=>url.pathname==='/trips');
    await sheet.waitFor({state:'hidden'});
  };
  await p.goto('/trips');
  await open(a);
  await sheet.getByLabel('Ghi nhanh chi riêng',{exact:true}).fill('55k cà phê riêng mình');
  const amount=sheet.getByLabel('Số tiền',{exact:true});
  assert.equal(await amount.inputValue(),'55.000');
  await leave();
  await open(b);
  assert.equal(await amount.inputValue(),'');
  assert.doesNotMatch(await sheet.innerText(),/cà phê|Hồ buổi sớm|55\.000/iu);
  await leave();
  await open(a);
  await button(sheet,'Tiếp tục nhập').waitFor();
  assert.match(await sheet.innerText(),/Hồ buổi sớm/);
  await shot(p,'dalat-return-to-draft-'+width);
  await button(sheet,'Tiếp tục nhập').click();
  assert.equal(await amount.inputValue(),'55.000');
  assert(await sheet.locator('.tm-expense-private input').isChecked());
  assert.equal(await sheet.locator('input[name=note]').inputValue(),'cà phê');
  await leave();
  await open(a);
  await button(sheet,'Bỏ nháp').click();
  assert.equal(await amount.inputValue(),'');
  await p.keyboard.press('Escape');
  for(const trip of [a,b])for(const scope of ['shared','private']){
    assert.equal((await call(owner,trip.trip+'/expenses?visibility='+scope)).items.length,0);
  }
  await record({id:'C05',width,continued:true,discarded:true,otherTripEmpty:true,writes:0});
}
