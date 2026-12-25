import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {installMeter} from '../m6-meter.mjs';
import {seed} from './measure.mjs';
import {sourceRef,itemRef} from '../../services/api/src/disc/outbox.ts';
import {drain} from '../../services/api/src/disc/worker.ts';
const key=()=>randomBytes(10).toString('hex');
const route='/v1/discovery/admin',prefs='/v1/account/discovery';

export async function policyTest({db,reader,writer,story,login,report,wait,shot}){
  process.env.TRIPMATE_DISC_OPERATOR='beta2-demo-ux4';
  const operator=await login(3);
  const config=(await call(operator,route)).config;
  const value={...config,ranking:{...config.ranking,pool:20,pageSize:8,fresh:false}};
  const compare=(scenario='new',policy=value)=>call(operator,route+'/preview',{scenario,value:policy});
  await call(reader,route+'/preview',{scenario:'new',value},'POST',403);
  const set=async dismissed=>call(operator,prefs,{...await call(operator,prefs),operationId:key(),dismissed},'PUT');
  await set(['place:da-lat']);
  const hidden=await compare('cafe');
  const muted=[hidden.actual,hidden.proposed].every(v=>![...v.cards,...v.excluded].some(row=>row.id==='da-lat'));
  await set([]);
  const owner=(await sourceRef(db,'post',story.id).get()).get('uid');
  const base=Date.now()-60000;
  await seed(db,owner,0,64,base);
  const prepare=db.batch();
  for(let i=0;i<64;i++)prepare.update(itemRef(db,'post','scale-'+String(i).padStart(5,'0')),{mode:'ready'});
  await prepare.commit();
  const notice=(await call(writer,'/v1/community',{operationId:key(),kind:'status',body:'Phố cổ Hội An, lối vào hẹp.',
    experience:{kind:'caution',month:'2025-10',recheckOn:new Date(Date.now()+864000000).toISOString().slice(0,10)},
    visibility:'public',placeIds:['hoi-an'],mediaIds:[],guideId:null})).id;
  await wait(650);await drain(db,{batch:12});
  const warning=(await itemRef(db,'post',notice).get()).data();
  await call(operator,route+'/review',{kind:'post',id:notice,generation:warning.generation,revision:0,action:'verify',
    reason:'Đối chiếu cảnh báo theo vị trí',category:'recheck',until:Date.now()+300000});
  // Index order differs from document ID order. Include one synthetic duplicate.
  const newest='scale-00062',copy='scale-00061',first='scale-00063';
  for(const id of [first,copy])await itemRef(db,'post',id).update({rank:96,fingerprint:'duplicate-example'});
  for(const ref of [itemRef(db,'post',newest),sourceRef(db,'post',newest)])await ref.update({createdAt:Date.now()});
  const meter=installMeter();
  const run=async()=>{
    const cost=meter.start();
    try{return {cost,result:await compare()}}finally{meter.end()}
  };
  const {cost,result}=await run();
  meter.close();
  const list=v=>[...v.cards,...v.excluded];
  const ids=v=>list(v).map(row=>row.id);
  const checks={muted,ranked:ids(result.actual).includes(first),fresh:ids(result.actual).includes(newest),
    warning:!result.actual.cards.some(c=>c.id===notice),duplicate:result.actual.excluded.some(c=>c.why==='duplicate')};
  console.log('Comparison controls',checks,cost);
  assert(Object.values(checks).every(Boolean),'same rights and candidate sources as discovery');
  assert.equal(result.revision,0);
  assert(!JSON.stringify(result).match(/fingerprint|beta2-demo|owner|generation|checksum/));
  assert.equal(cost.writes,0);
  assert.equal(result.proposed.cards.length,8);
  assert.equal(result.actual.modelCalls,0);
  assert.equal(result.proposed.modelCalls,0);

  const shape=rows=>rows.map(c=>c.kind+':'+c.id);
  const feed=async()=>shape((await call(operator,'/v1/discovery?session=preview')).items);
  assert.deepEqual(shape(result.actual.cards),await feed(),'actual preview should match the first discovery page');
  assert(!result.proposed.cards.some(c=>c.id===newest));
  assert.deepEqual([result.actual.queryLimit,result.proposed.queryLimit],[4,3]);
  assert.deepEqual([result.actual.resultLimit,result.proposed.resultLimit],[88,57]);
  const {tab}=operator;
  await tab.setViewportSize({width:390,height:844});
  tab.setDefaultTimeout(12000);
  await tab.goto('/settings/discovery-review');
  await tab.getByText('So sánh và khôi phục cấu hình',{exact:true}).click();
  await tab.getByLabel('Lý do thay đổi').fill('Thử hạn mức trên máy');
  const input=tab.getByLabel('Cấu hình thử');
  const button=name=>tab.getByRole('button',{name,exact:true});
  const apply=button('Áp dụng trên máy thử');
  let release,received;
  const held=new Promise(done=>release=done);
  const ready=new Promise(done=>received=done);
  await tab.route('**/discovery/admin/preview',async route=>{
    const reply=await route.fetch();
    received();await held;await route.fulfill({response:reply});
  },{times:1});
  await button('So sánh').click();
  await ready;
  await input.fill(JSON.stringify(value));
  release();
  await tab.waitForFunction(()=>![...document.querySelectorAll('button')].find(b=>b.textContent==='So sánh')?.disabled);
  assert(await apply.isDisabled(),'a delayed reply cannot approve a later edit');
  await button('So sánh').click();
  await tab.locator('.tm-review-results').waitFor();
  assert(await apply.isEnabled());
  await tab.locator('.tm-review-results').evaluate(el=>el.scrollIntoView({block:'start'}));
  await wait(350);await shot('comparison',tab);
  await button('Đề xuất').press('Enter');
  const panel=tab.locator('.tm-review-results');
  assert.equal(await panel.locator('section:visible li').count(),8);
  await tab.setViewportSize({width:320,height:760});
  await tab.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  const style=await tab.addStyleTag({content:'html{font-size:125%!important}'});
  await panel.locator('section:visible summary').press('Enter');
  await panel.evaluate(el=>el.scrollIntoView({block:'start'}));
  await wait(350);await shot('large',tab);
  await panel.locator('section:visible summary').press('Enter');
  await style.evaluate(el=>el.remove());
  await tab.emulateMedia({colorScheme:'light'});
  await tab.setViewportSize({width:1280,height:800});
  await panel.evaluate(el=>el.scrollIntoView({block:'start'}));
  assert.equal(await panel.locator('section:visible').count(),2);
  await wait(350);await shot('wide',tab);
  await apply.click();
  await tab.getByText(/Phiên bản 1 ·/).waitFor();
  assert.deepEqual(shape(result.proposed.cards),await feed(),'applied order should match preview');
  await call(operator,route+'/policy',{revision:1,rollback:0,reason:'Khôi phục sau kiểm thử'});
  assert.deepEqual((await call(operator,route)).config,config);
  await call(operator,'/v1/profiles/demo-companion/block',{enabled:true},'PUT');
  const blocked=await compare();
  assert(!JSON.stringify(blocked).includes('scale-'));
  await call(operator,'/v1/profiles/demo-companion/block',{enabled:false},'PUT');
  await sourceRef(db,'post',newest).update({visibility:'private'});
  assert(!JSON.stringify(await compare()).includes(newest));
  assert(report.screens.every(s=>!s.overflow));
  report.comparison={checks,cost,ordersMatched:[result.actual.cards.length,result.proposed.cards.length],restored:true,
    limits:[result.actual,result.proposed].map(v=>({queries:v.queryLimit,results:v.resultLimit,model:v.modelCalls})),blocked:true,withdrawn:true,staleDiscarded:true};
}
