import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(name,drop=[])=>JSON.parse(readFileSync(new URL(name+'.json',import.meta.url),'utf8'),
  (key,value)=>drop.includes(key)?undefined:value);
const sum=(rows,key)=>rows.reduce((a,row)=>a+row.probe[key],0);
const original=read('before');
const current=read('measured');
for(const [measured,control] of [['before','before-control'],['measured','control']]){
  assert.deepEqual(read(measured,['probe']),read(control));
  const {checks,rows}=read(measured);
  assert.deepEqual(checks.map(r=>r.n),[0,1,8,37,100]);
  for(const {n,returned,probe} of checks){
    assert.equal(n,returned);
    assert.equal(probe.entries,n);
    assert.equal(probe.tested,n);
    assert.equal(probe.scans,1);
  }
  assert.equal(rows.length,32);
  assert.equal(rows.filter(r=>r.status===200).length,9);
  assert.equal(rows.filter(r=>r.status===403).length,23);
  assert.equal(sum(rows,'ruleRefs'),149);
}
assert.deepEqual(current.rows,original.rows);
assert.deepEqual(read('control').replay.slice(0,9),read('before-control').replay);
assert.equal(original.replay.length,9);
assert.equal(current.replay.length,10);
assert.deepEqual(current.replay.map(r=>r.probe.entries),[109,0,12,24,21,0,300,600,597,10]);
for(const [i,row] of current.replay.entries()){
  assert(row.sameIdsAndOrder);
  assert.equal(row.probe.scans,2);
  assert.equal(row.probe.entries,row.probe.tested);
  if(i===9)continue;
  assert.equal(original.replay[i].probe.entries,2*row.count);
  assert(row.probe.entries<=original.replay[i].probe.entries);
}
const summary=[];
for(const size of ['small','large'])for(const variant of ['before','after','notes']){
  const name=size+'-'+variant;
  const drop=['probe','ms'];
  assert.deepEqual(read(name,drop),read('../workload/'+name,drop));
  const {rows}=read(name);
  assert.equal(rows.length,44);
  for(const r of rows){
    assert.equal(r.probe.scans,r.queries);
    assert.equal(r.probe.entries,r.probe.tested);
    assert.equal(r.writes,r.sent);
  }
  summary.push({name,...Object.fromEntries(['scans','entries','builds','entities'].map(k=>[k,sum(rows,k)]))});
}
console.table(summary);
console.log('OK: 264 requests, 32 access checks, 10 Today datasets, 5 calibration ranges');
