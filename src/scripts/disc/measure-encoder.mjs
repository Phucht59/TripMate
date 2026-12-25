import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {encoder} from './encoder.mjs';
import {inspect} from '../../services/api/src/disc/photos.ts';
const subjects=['bai-sao','m6-morning','ha-long','m6-cao-lau','hoi-an-cho','hai-cafe'];
const images=await Promise.all(subjects.map(async name=>(await inspect(await readFile('apps/web/public/assets/catalog/'+name+'.webp'))).thumbnail));
const jobs=[[0],[1,2],[3],[4,5],[0,4,5]].map(ids=>ids.map(i=>images[i]));
async function benchmark(idleMs){
  const metrics=[],model=encoder(metrics,{idleMs});
  const start=performance.now(),rows=[];
  try{
    const initial=model.encode(jobs[0]);
    await assert.rejects(model.encode(jobs[1]),/batch/);
    rows.push(await initial);
    for(const job of jobs.slice(1))rows.push(await model.encode(job));
  }finally{await model.close()}
  const elapsedMs=Math.round(performance.now()-start);
  const sum=k=>metrics.reduce((s,r)=>s+r[k],0);
  return {rows,stats:{elapsedMs,images:sum('images'),cpuMs:sum('cpuMs'),startupMs:sum('startupMs'),
    starts:metrics.filter(m=>!m.warm).length,inferenceMs:sum('inferenceMs'),peakBytes:Math.max(...metrics.map(m=>m.peakBytes))}};
}
const runs=[];
let reference;
for(const order of ['cold-first','warm-first','cold-first']){
  const results={order};
  for(const mode of order==='cold-first'?['cold','warm']:['warm','cold']){
    const {rows,stats}=await benchmark(mode==='cold'?0:15000);
    reference??=rows;
    assert.deepEqual(rows,reference);
    assert.equal(stats.starts,mode==='cold'?jobs.length:1);
    results[mode]=stats;
  }
  runs.push(results);
}
const median=mode=>Object.fromEntries(Object.keys(runs[0][mode]).map(k=>[k,runs.map(r=>r[mode][k]).sort((a,b)=>a-b)[1]]));
const trials=[],test=encoder(trials,{idleMs:150});
try{
  await assert.rejects(test.encode([]),/batch/);
  await assert.rejects(test.encode(Array(7).fill(images[0])),/batch/);
  await assert.rejects(test.encode([Buffer.alloc(1048577)]),/batch/);
  await assert.rejects(test.encode([Buffer.from('invalid')]));
  assert.deepEqual(await test.encode(jobs[0]),reference[0]);
  await new Promise(resolve=>setTimeout(resolve,450));
  assert.deepEqual(await test.encode(jobs[0]),reference[0]);
  assert.equal(trials.filter(m=>!m.warm).length,2);
}finally{await test.close()}
await assert.rejects(test.encode(jobs[0]),/closed/);
console.log(JSON.stringify({version:test.version,jobs:jobs.length,runs,cold:median('cold'),warm:median('warm'),outputsIdentical:true,
  rejectsOverlap:true,failedInputRecovered:true,closedAfterIdle:true,explicitStop:true},null,2));
