import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluate,invoice,schema} from './costs.mjs';
const config=schema.parse(JSON.parse(readFileSync(new URL('costs.json',import.meta.url))));
test('decimal units, views distinct from responses, no made-up tariffs',()=>{
  const a=evaluate(config,'growth','A');
  assert.equal(a.activity.returned,120000);
  assert.equal(a.activity.seen,720000);
  assert.equal(a.quantities.transfer,72);
  assert.equal(a.quantities.localModel,0);
  assert.equal(a.money.perKept,'UNKNOWN');
  assert.equal(a.recurring,'UNKNOWN');
  const b=evaluate({...config,assumptions:{...config.assumptions,bytesEach:40000}},'growth','B');
  assert.equal(b.quantities.transfer,48);
  assert.equal(b.quantities.cached,'UNKNOWN');
  assert.equal(b.quantities.localModel,7200);
});
test('remaining free quota consumed once per cycle, shared baseline and tier crossing',()=>{
  const rate={cycle:'month',remaining:5,used:90,unit:1,round:false,tiers:[{to:100,price:2},{to:null,price:1}]};
  assert.equal(invoice(rate,[10,10]),25);
  assert.equal(invoice({...rate,cycle:'day'},[10,10]),20);
  assert.equal(invoice({...rate,remaining:0,used:3,round:true,unit:10},[7]),0);
  assert.equal(invoice({...rate,remaining:0,used:3,round:true,unit:10},[8]),2);
  assert.throws(()=>schema.parse({...config,rates:{reads:{...rate,tiers:[{to:100,price:1}]}}}));
});
test('optional model is simulated, spike has one day, five images maximum, retries count',()=>{
  const high=evaluate(config,'high','C','double');
  assert.equal(high.quantities.optionalModel,720);
  assert.equal(high.activity.attempts,150000);
  assert.equal(high.activity.photos,360000);
  assert.equal(evaluate(config,'beta','A','peak').activity.returned,11700);
  assert.equal(evaluate({...config,assumptions:{...config.assumptions,retry:.1}},'beta','A','backfill').activity.attempts,2640);
});
