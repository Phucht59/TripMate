// Offline audit of the committed DISC-2 evidence. This checks consistency,
// not the truth of independent labels or the state of a live deployment.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {resolve,relative,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {desk} from './editor.mjs';

const dir=fileURLToPath(new URL('../../../docs/discovery-v2/',import.meta.url));
const read=name=>JSON.parse(readFileSync(resolve(dir,name+'.json'),'utf8'));
const files=readdirSync(dir,{recursive:true});
let links=0,photos=0,reports=0;
for(const file of files){
  const path=resolve(dir,file);
  if(file.endsWith('.md')){
    const body=readFileSync(path,'utf8');
    for(const [,name] of body.matchAll(/\]\((?!https?:)([^)]+)\)/g)){
      const dest=resolve(dirname(path),name);
      assert(!relative(resolve(dir,'../..'),dest).startsWith('..') && existsSync(dest),file+' -> '+name);
      links++;
    }
  }else if(file.endsWith('.json')){
    const report=read(file.slice(0,-5));
    if(report.errors)assert.deepEqual(report.errors,[],file);
    for(const row of report.screens??[]){
      assert.equal(row.overflow,0,file);
      if(file.endsWith('report.json'))assert(existsSync(resolve(dirname(path),row.name+'.png')),file+' '+row.name);
    }
    reports++;
  }else if(file.endsWith('.png')){
    const decoded=await sharp(path,{failOn:'warning'}).stats();
    assert(decoded.channels.some(c=>c.stdev>1),'blank '+file);
    photos++;
  }
}
const inventory=read('inventory');
const current=desk('audit');
assert.equal(current.digest,inventory.digest,'the editorial snapshot has changed');
for(const row of inventory.rows){
  assert(row.eligible && row.source && row.save && row.target==='/places/'+row.id.replace('__','?note='));
  if(row.image)assert(row.credit?.author && row.credit?.license && existsSync(fileURLToPath(new URL('../../apps/web/public'+row.image,import.meta.url))));
}
const {pages,eligible,back}=read('supply/report').supply;
assert(eligible>=80 && pages.length===4 && back.focus && back.shift<=4);
const first=pages.slice(0,2).flatMap(p=>p.cards);
assert.equal(new Set(first.map(c=>c.kind+':'+c.id)).size,40);
const covers=first.map(c=>c.image).filter(Boolean);
assert.equal(new Set(covers).size,covers.length);
assert(pages[0].sources>=3);
for(const page of pages){
  assert.equal(page.cards.length,20);
  assert(!page.adjacent.length && page.topics>=4 && page.places>=4 && page.maxPlace<=3 && page.maxAuthor<=2);
}
assert(pages.slice(2).every(page=>page.vsSeen>=12 && page.vsAll>=12));
const trip=read('journey/report');
assert.deepEqual(trip.sessions.map(s=>s.width),[390,1440]);
assert(trip.sessions.every(s=>s.reloaded && s.activities===1 && s.privateNoteKeptOut));
assert(trip.rollback.restored && trip.rollback.records.every(r=>r.unchanged));
assert(trip.coffee.staleDelete===409 && trip.coffee.viewer===403 && trip.coffee.afterReplay===2);
const mob=read('mobile/report').device.kayak;
assert(Math.abs(mob.start-mob.end)<=4 && mob.focus);
const standard=read('album-standard/report').album;
assert(standard.length===6 && standard.every(row=>row.delta<=4 && row.late.restored));
const stats=read('performance');
assert(stats.browser.length===8 && stats.browser.every(b=>b.transfer.n===10));
assert(stats.comparison.filter(c=>c.pass==='warm').every(c=>c.deltaPercent.transfer<=-20));
assert(stats.comparison.every(c=>c.deltaPercent.grid<=10));
const scale=read('after/scale');
assert.equal(scale.scale.reduce((n,x)=>n+x.runs,0),1024);
assert(scale.scale.every(r=>r.writes===0) && !scale.inferencesOnRead);
const loads=read('checks/parallel').loads;
assert.equal(loads.reduce((n,r)=>n+r.pages,0),256);
assert(loads.every(r=>r.sdkPerPage.writes===0 && r.modelCalls===0));
assert.equal(read('blind').independentLabels,0);
console.log(JSON.stringify({reports,photos,links,ideas:inventory.eligible,distinct:first.length,concurrentPages:256}));
