// A bounded, read-only release probe. No user identity, trips or events.
// Measure from this machine. These are synthetic timings, never global SLIs.
import assert from 'node:assert/strict';

const [tier,commit]=process.argv.slice(2);
assert(['prod','stg'].includes(tier) && /^[a-f0-9]{40}$/.test(commit??''));
const web=tier==='prod'?'https://heytripmate.me':'https://tripmate-stg-518b6.web.app';
const api=tier==='prod'?'https://api.heytripmate.me':'https://tripmate-stg-api-518b6.vercel.app';
const checks=[
  ['ăn sáng Đà Lạt','vn-banh-can-tang-bat-ho'],['cafe ven ho da lat','vn-thuy-ta'],
  ['Bún bò Huế','vn-bun-bo-quan-cam'],['Hà Nội ẩm thực','vn-banh-mi-dan-to'],
  ['bánh mì Hội An','vn-banh-mi-phuong'],['mưa ở Đà Nẵng','vn-bao-tang-dieu-khac-cham'],
  ['Hà Giang','vn-pho-co-dong-van'],['Đà Lạt đi cùng trẻ nhỏ','vn-quang-truong-lam-vien'],
  ['Nha Trang','vn-bai-bien-nha-trang'],['kayak','vn-cua-hang-luon'],
];
const durations=[],failed=[];
let requests=0,bytes=0;
async function get(url,format='json'){
  requests++;
  const start=performance.now();
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{Origin:web}});
  const raw=await r.text();
  bytes+=Buffer.byteLength(raw);
  assert.equal(r.status,200);
  if(format==='svg'){
    assert.match(r.headers.get('content-type'),/image\/svg/);
    assert.match(raw,/<svg/);
    return;
  }
  if(url.includes('/v1/places?'))durations.push(Math.round(performance.now()-start));
  return JSON.parse(raw);
}
const health=await get(api+'/api/health');
assert(health.ok && health.release===commit);
assert.equal((await get(web+'/release.json')).release,commit);
for(const file of ['coast','coffee','heritage','meal','ridge','walk']){
  await get(web+'/assets/pins/'+file+'.svg','svg');
}
for(const [query,pin] of checks){
  for(const value of [query,query.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase()]){
    try{
      const data=await get(api+'/v1/places?discovery=1&query='+encodeURIComponent(value));
      assert(data.items.some(row=>row.id===pin && !row.match && row.coordinates?.length===2));
    }catch{failed.push({value,pin})}
  }
}
durations.sort((a,b)=>a-b);
const percentile=n=>durations[Math.ceil(n*durations.length)-1]??null;
const p95=percentile(.95);
const report={at:new Date().toISOString(),tier,commit,requests,uncompressedBytes:bytes,
  publicSearch:{attempts:checks.length*2,failed,p50ms:percentile(.50),p95ms:p95,maxMs:durations.at(-1)},
  warnings:[...p95>2000?['search-p95-over-2s']:[],...bytes>800000?['payload-over-800KB']:[]]};
console.log(JSON.stringify(report,null,2));
if(failed.length)process.exitCode=1;
