import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {reportLoad,singleRangeBound} from './load-accounting.mjs';

test('cost per success retains work done for access denials and separates their latency',()=>{
  const row=reportLoad({queries:5,bytes:240},[9,11,7],[81]);
  assert.equal(row.n,4);
  assert.equal(row.p95Ms,81);
  assert.equal(row.medianMs,10);
  assert.equal(row.completedP95Ms,11);
  assert.equal(row.deniedP95Ms,81);
  assert.deepEqual(row.per1000,{queries:1250,bytes:60000});
  assert.deepEqual(row.per1000Completed,{queries:1667,bytes:80000});
  assert.equal(reportLoad({bytes:50},[],[10]).per1000Completed,null);
  assert.equal(reportLoad({bytes:50},[11],[]).deniedP95Ms,null);
  assert.throws(()=>reportLoad({},[NaN],[]));
});

test('only claim a single-field upper bound for known Firestore query shapes',()=>{
  const clause=(fieldPath,op='EQUAL')=>({fieldFilter:{field:{fieldPath},op}});
  const orderBy=[{field:{fieldPath:'date'}}];
  const pair=(a,b)=>({compositeFilter:{op:'AND',filters:[a,b]}});
  assert(singleRangeBound({where:clause('owner'),orderBy}));
  assert(singleRangeBound({where:pair(clause('state'),clause('date','LESS_THAN')),orderBy}));
  assert(!singleRangeBound({where:clause('__name__'),orderBy}));
  assert(!singleRangeBound({where:pair(clause('age','GREATER_THAN'),clause('date','LESS_THAN'))}));
  for(const query of [undefined,{offset:1},{endAt:{}},{startAt:{}},{findNearest:{}},{where:{unaryFilter:{}}}]){
    assert.equal(singleRangeBound(query),false);
  }
});
