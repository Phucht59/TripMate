import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {key,newPlan,ownerOf} from './trip-fixture.mjs';

export async function checkReport({p,record,shot},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const owner=await ownerOf(p);
  const {trip,read}=await newPlan(owner,{title:'Hai loại tiền'});
  const ledger=trip+'/expenses';
  const overview=()=>call(owner,ledger+'/overview');
  const secret=key();
  const add=async(visibility,originalAmount,currency,category)=>{
    await call(owner,ledger,{baseRevision:(await read()).trip.revision,operationId:key(),category,
      currency,originalAmount,visibility,splitWith:[],note:secret,
      ...(visibility==='private' && {independentPrivate:true})});
  };
  await add('shared',120000,'VND','Di chuyển');
  await add('shared',100,'THB','Di chuyển');
  await add('private',55000,'VND','Ăn uống');
  const initial=await overview();
  assert.deepEqual(initial.sharedActual,{VND:120000,THB:10000});
  assert.deepEqual(initial.privateActual,{VND:55000});
  const modal=p.locator('.tm-cost-report');
  const button=name=>modal.getByRole('button',{name,exact:true});
  const preview=async()=>{
    await p.locator('.tm-report-open').click();
    await button('Xem trước tệp CSV').click();
    await button('Tải bản tóm tắt CSV').waitFor();
    assert(!(await modal.innerText()).includes(secret));
    assert(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  };
  const download=async (filename,expected)=>{
    await preview();
    await shot(p,'dalat-csv-'+filename+'-'+width);
    const [file]=await Promise.all([p.waitForEvent('download'),button('Tải bản tóm tắt CSV').click()]);
    try{
      assert.equal(file.suggestedFilename(),'TripMate-chi-'+filename+'.csv');
      const text=await readFile(await file.path(),'utf8');
      assert(!text.includes(secret));
      const [header,...rows]=text.replace(/^\ufeff/,'').split('\r\n');
      assert.equal(header,'"Phạm vi","Hạng mục","Loại tiền","Thực chi"');
      assert.deepEqual(rows.sort(),expected.sort());
    }finally{await file.delete()}
    await modal.waitFor({state:'hidden'});
  };
  await p.goto(ledger.slice(3));
  await download('chung',['"Chi phí chung","Di chuyển","VND","120000"','"Chi phí chung","Di chuyển","THB","100.00"']);
  await p.locator('.tm-ledger-scope').getByRole('button',{name:'Chỉ mình tôi',exact:true}).click();
  await p.locator('.tm-ledger[data-shared=false][data-empty=false]').waitFor();
  await download('rieng',['"Chi phí riêng","Ăn uống","VND","55000"']);
  let exported=false;
  const detect=()=>{exported=true};
  p.on('download',detect);
  try{
    await preview();
    await add('private',5000,'VND','Khác');
    if(await button('Tải bản tóm tắt CSV').isVisible())await button('Tải bản tóm tắt CSV').click();
    await modal.getByRole('alert').waitFor();
    assert.equal(exported,false);
    assert.deepEqual((await overview()).privateActual,{VND:60000});
    await shot(p,'dalat-csv-outdated-'+width);
  }finally{p.off('download',detect)}
  await record({id:'A32',width,shared:initial.sharedActual,private:initial.privateActual,
    files:2,scopeChecked:true,notesExcluded:true,staleExportBlocked:true});
}
