// Convert two completed, matched emulator runs to a reviewable report. No HTTP access.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const archive=fileURLToPath(new URL('../../../docs/qa/tm94/performance/',import.meta.url));
const local=fileURLToPath(new URL('../../.local/tm94/',import.meta.url));
const publish=process.argv.includes('--archive');
const paths=['reference.json','reference-api.json','timings/results.json','throughput/results.json'];
const names=['reference.json','reference-api.json','current.json','current-api.json'];
const reports=names.map((n,i)=>JSON.parse(readFileSync(resolve(publish?local:archive,publish?paths[i]:n),'utf8')));
const [reference,earlier,current,later]=reports;
assert.equal(reference.base,'b86dbe946cdae3f84c28e7e8060d042680ac90a4');
assert.equal(reference.base,earlier.base);
assert.equal(current.base,later.base);
assert.notEqual(current.base,reference.base);
assert.equal(new Set(reports.map(r=>r.engine)).size,1);
const labels={cold:'Mở lạnh',warm:'Mở lại',reload:'Tải lại',back:'Quay lại',more:'Xem tiếp',failure:'Lỗi tùy chọn'};
function stats(values){
  const xs=values.filter(Number.isFinite).sort((a,b)=>a-b);
  const n=xs.length;
  if(!n)return null;
  const round=v=>Number(v.toFixed(4));
  return {n,median:round((xs[Math.floor((n-1)/2)]+xs[Math.floor(n/2)])/2),p75:round(xs[Math.ceil(n*.75)-1])};
}
function summarise(report){
  assert.equal(report.suite,'timings');
  const rows=report.observations.flatMap(r=>r.samples);
  assert.equal(rows.length,55);
  const phases={};
  for(const width of [390,1440])for(const phase of Object.keys(labels)){
    if(phase==='failure' && width!==1440)continue;
    const group=rows.filter(r=>r.view===width && r.phase===phase);
    assert.deepEqual(group.map(r=>r.iteration),[0,1,2,3,4]);
    if(phase!=='failure')assert(group.every(r=>r.cards===(phase==='more'?40:20)));
    if(phase==='warm')assert(group.every(r=>r.visible>0 && r.decodedFeedBytes>0));
    phases[width+'-'+phase]=Object.fromEntries(Object.keys(group[0]).filter(k=>!['view','phase','iteration'].includes(k)).map(k=>[k,stats(group.map(r=>r[k]))]));
  }
  return phases;
}
const base=summarise(reference),candidate=summarise(current);
assert.equal(candidate['1440-failure'].cards.median,0);
const api=([earlier,later]).map(report=>{
  assert.equal(report.suite,'throughput');
  const data=report.observations[0];
  assert.equal(data.modelCalls,0);
  assert(data.privacy.erased && data.privacy.staleReplayRejected);
  assert.equal(data.phases.warm.ms.n,60);
  assert.equal(data.phases.warm.writes.max,0);
  return data.phases;
});
const pct=(a,b)=>Number(((b/a-1)*100).toFixed(1));
const change={};
const table=[
 '# Đo lặp trên Edge '+reference.engine,
 '',
 'Bản gốc `'+reference.base.slice(0,8)+'` và bản thử `'+current.base.slice(0,8)+'`. Dữ liệu trên máy cục bộ, cùng kích thước, giá trị khởi tạo thứ tự gợi ý và điều kiện lưu tệp tĩnh. Mỗi dòng có 5 lần mỗi bản. Mỗi cặp số là trung vị / p75. Dấu trừ ở chênh lệch byte nghĩa là tải ít hơn. Mỗi lượt mở, tải lại và quay lại có 20 thẻ. Xem tiếp có 40 thẻ.',
 '',
 '| Rộng | Hành động | Sẵn sàng gốc (ms) | Sẵn sàng mới (ms) | Byte gốc | Byte mới | Δ trung vị |',
 '|---:|---|---:|---:|---:|---:|---:|',
];
const pair=(r,k)=>r[k]?r[k].median+' / '+r[k].p75:'—';
for(const [id,one] of Object.entries(base)){
 const two=candidate[id];
 const [w,phase]=id.split('-');
 const delta=pct(one.bytes.median,two.bytes.median);
 change[id]={bytes:delta,ready:pct(one.ready.median,two.ready.median)};
 if(one.grid && two.grid)change[id].grid=pct(one.grid.median,two.grid.median);
 table.push('| '+[w,labels[phase],pair(one,'ready'),pair(two,'ready'),pair(one,'bytes'),pair(two,'bytes'),delta+'%'].join(' | ')+' |');
}
table.push('','## Lần vẽ lưới đầu tiên','','| Rộng | Lượt | Lưới gốc (ms) | Lưới mới (ms) | Δ trung vị | LCP gốc (ms) | LCP mới (ms) | CLS mới |','|---:|---|---:|---:|---:|---:|---:|---:|');
for(const [id,one] of Object.entries(base)){
 if(!one.grid || id.endsWith('-failure'))continue;
 const [w,key]=id.split('-'),two=candidate[id];
 table.push('| '+[w,labels[key],pair(one,'grid'),pair(two,'grid'),change[id].grid+'%',pair(one,'lcp'),pair(two,'lcp'),pair(two,'cls')].join(' | ')+' |');
}
table.push('','## Hàm phục vụ Khám phá','','| Dữ liệu | Lượt | Trung vị (ms) | p75 (ms) | p95 (ms) | Khóa | Truy vấn | Hàng truy vấn | Ghi | Trúng cache nguồn |','|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for(const [i,phases] of api.entries())for(const [k,r] of Object.entries(phases)){
 table.push('| '+[(i?'Mới':'Gốc')+' · '+labels[k],r.ms.n,r.ms.median.toFixed(1),r.ms.p75.toFixed(1),r.ms.p95?.toFixed(1)??'—',r.keys.median,r.queries.median,r.results.median,r.writes.median,r.hits+'/'+r.ms.n].join(' | ')+' |');
}
const apiP95=pct(api[0].warm.ms.p95,api[1].warm.ms.p95);
table.push('','Chênh lệch p95 phục vụ nóng là '+apiP95+'%. Đây là thời gian của hàm lấy dữ liệu và xếp hạng, chưa gồm đường truyền, nén, đăng nhập và hiển thị. [Phương pháp và chi phí](README.md).','');
table.push('## Tài nguyên cho 1.000 đơn vị đo trên web','',
  'Lấy tổng từng chỉ tiêu trong năm lần mở lại của từng khổ màn hình, chia cho số trang hoặc số thẻ đủ điều kiện rồi nhân 1.000. Mỗi thẻ phải hiện ít nhất một nửa trong khoảng một giây lúc tab hoạt động. Với thẻ cao hơn khung nhìn, so với nửa chiều cao khung. Cột yêu cầu gồm cả tệp có sẵn trong cache. Khóa gồm cả lượt đọc không tìm thấy. Đây là đơn vị kỹ thuật trong cửa sổ quan sát, chưa tính giá.','',
  '| Bản | Rộng | Mẫu số × 1.000 | Yêu cầu | Trong cache | Gọi API | Khóa | Truy vấn | Ghi | Byte ảnh | Byte nguồn | Tổng byte |',
  '|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for(const [version,data] of [['Gốc',reference],['Mới',current]]){
 for(const width of [390,1440]){
  const group=data.observations.flatMap(r=>r.samples).filter(s=>s.phase==='warm' && s.view===width);
  const total=k=>group.reduce((sum,r)=>sum+r[k],0);
  for(const [unit,den] of [['trang',group.length],['thẻ',total('visible')]]){
    const values=['requests','cached','api','keys','queries','writes','images','feedBytes','bytes'].map(k=>Math.round(total(k)*1000/den));
    assert(values.every(Number.isFinite));
    table.push('| '+[version,width,unit+' (n = '+den+')',...values].join(' | ')+' |');
  }
 }
}
const op=later.observations[0].ops;
table.push('','Trong phép thử máy chủ tách riêng, một lần lưu dùng '+op.save.keys+' khóa và '+op.save.writes+
  ' lượt ghi. Lặp 1.000 lần cùng kiểu thao tác sẽ dùng '+op.save.keys*1000+' khóa và '+op.save.writes*1000+
  ' lượt ghi, chưa gồm mở trang hay các bước khác của phiên. Gửi lại phản hồi đã ghi có '+op.replay.writes+' lượt ghi mới. [Dự toán ảnh mới và phiên hữu ích](README.md).','');
const save=(name,data)=>{
 const path=resolve(archive,name);
 if(publish)writeFileSync(path,data);
 else assert.equal(readFileSync(path,'utf8').replaceAll('\r\n','\n'),data);
};
if(publish){
 mkdirSync(archive,{recursive:true});
 reports.forEach((r,i)=>save(names[i],JSON.stringify(r,null,2)+'\n'));
}
save('comparison.json',JSON.stringify({base,candidate,change,apiP95},null,2)+'\n');
save('ket-qua.md',table.join('\n'));
console.log({change,apiP95});
