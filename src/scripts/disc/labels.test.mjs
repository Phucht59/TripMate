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

test('a relevant search answer is not automatically a home recommendation',()=>{
  const votes=['r1','r2'].map(reviewer=>({...vote,reviewer,surfaces:['search']}));
  const r=evaluate(kept,votes,[list,{...list,id:'two',scope:'search'}]).results;
  assert.equal(r['B|home'].precisionAt20.n,0);
  assert.equal(r['B|home'].recall.d,0);
  assert.equal(r['B|search'].precisionAt20.n,1);
  const split=evaluate(kept,[vote,votes[1]],[list]);
  assert.deepEqual(split.pending,['x']);
  assert.equal(split.results['B|home'].missingEligible,1);
});
test('no acceptable cover, locked cover and repeated cards never inflate cover accuracy',()=>{
  const votes=['r1','r2'].map(reviewer=>({...vote,reviewer,covers:[]}));
  const noChoice=evaluate(kept,votes,[list]).results['B|home'];
  assert.equal(noChoice.coverAccuracy.d,0);
  assert.equal(noChoice.noChoice,1);
  const ok=[vote,{...vote,reviewer:'r2'}];
  const locked=evaluate([{...kept[0],lockCover:true}],ok,[{...list,items:[{id:'x',cover:1}]}]).results['B|home'];
  assert.equal(locked.coverAccuracy.d,0);
  assert.equal(locked.locked,1);
  assert.throws(()=>evaluate([{...kept[0],lockCover:true}],ok,[list]),/locked/);
  const r=evaluate(kept,ok,[{...list,items:[{id:'x',cover:null},...list.items]}]).results['B|home'];
  assert.equal(r.coverAccuracy.d,1);assert.equal(r.coverAccuracy.n,0);
  assert.equal(r.byClass.landscape.missed,0);
});
test('matched modes use identical candidate pools, unpaired comparisons and missing votes are explicit',()=>{
  const a={...list,mode:'A',items:[]};
  assert.throws(()=>evaluate(kept,[],[list,{...a,eligible:[]}]),/different eligible/);
  const r=evaluate(kept,[],[list,{...a,id:'unmatched'}]);
  assert.equal(r.comparisons[0].paired,0);
  assert.equal(r.comparisons[0].deltaPrecisionAt20,null);
  assert.equal(r.results['B|home'].complete,false);
  const pair=evaluate(kept,[vote,{...vote,reviewer:'r2'}],[a,list]);
  assert.equal(pair.comparisons[0].deltaPrecisionAt20,.05);
  assert.equal(pair.results['A|home'].byClass.landscape.missed,1);
  assert.equal(pair.results['A|home'].empty,1);
  assert.equal(pair.results['B|home'].complete,false);
});
test('duplicate anonymous IDs or aliased reviewer IDs fail, unresolved votes do not fill class targets',()=>{
  assert.throws(()=>prepare({...data,samples:[source,{...source,id:'other'}]},()=>'x'));
  assert.throws(()=>evaluate(kept,[vote,{...vote,reviewer:'R1'}],[list]));
  const r=evaluate(kept,[vote],[list]);
  assert.equal(r.labelsByClass.landscape.missing,150);
  assert.equal(r.labelsByClass.landscape.test,0);
  assert.throws(()=>evaluate(kept,[{...vote,surfaces:['?','home']}],[list]));
});
