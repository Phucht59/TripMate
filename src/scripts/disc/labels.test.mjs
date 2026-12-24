import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepare,evaluate} from './labels.mjs';
const source={author:'a',cluster:'one',date:'2026-03-02',id:'x',hard:true,primary:'landscape',place:'Hạ Long',
  permitted:true,licenseRef:'demo',body:'Trên vịnh',photos:['one.webp','two.webp']};
const data={trainEnd:'2026-01-31',validationEnd:'2026-02-28',samples:[source]};
const vote={id:'x',reviewer:'r1',travel:3,inspiration:2,usefulness:1,confidence:2,suitable:'yes',spam:'no',
  topics:['Biển đảo'],surfaces:['home'],covers:[2]};
const list={mode:'B',scope:'home',id:'one',eligible:['x'],items:[{id:'x',cover:2}]};
const kept=prepare(data,()=>'x').kept;
test('rights, blinding, transitive author and photo isolation',()=>{
  assert.throws(()=>prepare({...data,samples:[{...source,permitted:false}]}));
  assert.throws(()=>prepare({...data,samples:[{...source,likes:999}]}));
  assert.deepEqual(Object.keys(prepare(data).blind[0]),['id','body','place','photos']);
  const join=prepare({...data,samples:[source,{...source,id:'y',cluster:'two',photos:['three.webp']},
    {...source,id:'z',author:'b',cluster:'third',photos:['three.webp'],date:'2026-01-01'}]});
  assert.deepEqual(join.excluded,['x','y','z']);
});
test('hard cases require distinct votes, abstention and adjudication',()=>{
  assert.deepEqual(evaluate(kept,[vote],[list]).pending,['x']);
  assert.throws(()=>evaluate(kept,[vote,vote],[list]));
  const pair=[vote,{...vote,reviewer:'r2',suitable:'?'}];
  assert.equal(evaluate(kept,pair,[list]).resolved,0);
  const result=evaluate(kept,[...pair,{...vote,reviewer:'r3',resolution:'Đủ ngữ cảnh'}],[list]).results['B|home'];
  assert.equal(result.short,1);
  assert.equal(result.precisionAt20.value,.05);
  assert.equal(result.coverAccuracy.value,1);
  assert.equal(result.recall.value,1);
  assert.equal(result.spam.d,1);
});
test('duplicates do not inflate relevance, test set only',()=>{
  const votes=[vote,{...vote,reviewer:'r2'}];
  assert.throws(()=>evaluate([{...kept[0],split:'train'}],votes,[list]));
  const r=evaluate(kept,votes,[{...list,items:[...list.items,...list.items]}]).results['B|home'];
  assert.equal(r.precisionAt20.n,1);
  assert.equal(r.duplicates.value,.5);
});
