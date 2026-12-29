// node scripts/tm94/price-load.mjs <C18 results.json> > <estimate.json>
// Standard list price in nam5 on 2026-12-29. Change the rate for a different
// region or date. No billing credentials or application identifiers required.
import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';

const {observations}=JSON.parse(await readFile(process.argv[2],'utf8'));
const usdPer100k=0.06;
const rows=[];
const totals={requests:0,completed:0,denied:0,queries:0,bounded:0,bytes:0,writes:0,readUnits:0};
for(const sample of observations){
  assert.equal(sample.id,'C18');
  assert.equal(sample.client,'loopback');
  assert.equal(sample.vision,false);
  for(const stage of ['before','after','parallel']){
    const groups=stage==='parallel'?['feed','plan','roster','personal']:['feed','plan','roster'];
    for(const task of groups){
      const {n,totals:counts,completed,denied,completedP95Ms,deniedP95Ms,concurrent}=sample[stage][task];
      assert(completed>0 && completed+denied===n);
      assert.equal(denied,stage==='parallel' && ['roster','personal'].includes(task)?n/4:0);
      const {keys,queries,boundedQueries,emptyQueries,results,bytes,writes}=counts;
      assert(keys===counts.found+counts.missing && queries>=boundedQueries && emptyQueries<=queries);
      assert.equal(writes,0);
      const readUnits=keys+results+emptyQueries;
      const factor=1000/completed;
      const per1000Completed={
        apiCalls:Math.round(n*factor),deniedCalls:Math.round(denied*factor),
        queryCalls:Math.round(queries*factor),jsonBytes:Math.round(bytes*factor),
        readUnits:Math.round(readUnits*factor),readUsdBeforeFree:+(readUnits*factor*usdPer100k/100000).toFixed(7),
        queriesRequiringIndexReview:Math.round((queries-boundedQueries)*factor),additionalDocuments:writes,
      };
      rows.push({width:sample.width,stage,task,concurrent,attempted:n,completed,denied,completedP95Ms,deniedP95Ms,per1000Completed});
      for(const [k,v] of Object.entries({requests:n,completed,denied,queries,bounded:boundedQueries,bytes,writes,readUnits})){
        totals[k]+=v;
      }
    }
  }
}
assert.deepEqual(observations.map(s=>s.width).sort((a,b)=>a-b),[390,1440]);
const per1000=1000/totals.completed;
console.log(JSON.stringify({
  scope:'Authenticated HTTP reads in the local emulator. Expected denials are workload, not successful tasks.',
  sources:['https://cloud.google.com/firestore/pricing?hl=en','https://firebase.google.com/docs/firestore/pricing?hl=en'],
  scenario:{location:'nam5',edition:'Standard',usdPer100k,freeReadsPerDay:50000,
    reads:'One per document key requested including misses, one per result, one per empty query.',
    index:'No index-read surcharge modeled for a verified upper bound of one range field. No physical index scan counters in this emulator.',
    exclusions:['existing data at rest','fixture creation and cleanup','hosting and compute','wire and TLS overhead','cache','other account usage and discounts']},
  totals, mixPer1000Completed:{
    jsonBytes:Math.round(totals.bytes*per1000),
    readUnits:Math.round(totals.readUnits*per1000),
    readUsdBeforeFree:+(totals.readUnits*per1000*usdPer100k/100000).toFixed(7)
  },rows
},null,2));
