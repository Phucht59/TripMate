// Offline review page. Link only to enumerated local screenshots and measurements.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {proofs} from './evidence.mjs'
const dir=resolve('../docs/qa96')
const out=resolve('../output/QA96')
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const {baseline,p1}=json(dir+'/cases.json')
const current=json(dir+'/results.json')
const journeys=json(dir+'/journeys.json')
const audit=json(out+'/trang-thai.json')
const builds=existsSync(dir+'/integration.json')?json(dir+'/integration.json'):[]
const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pairs=[
 ['Q02','Quay lại bài trên điện thoại','FDR0/return-390-1-button','FD3/return-390-1-button'],
 ['Q14','Màn mở Khám phá','GRID0/opening-390','GRID6/opening-390'],
 ['Q23','Tìm theo giá một ly','R0/Q23-desk','BS2/budget-1536'],
 ['Q41','Vùng chạm trên bản đồ','R0/Q41-320-stable','M2/map-direct-320'],
 ['Q48','Nhãn và nút tạo lịch','R0/Q48-R0','R0/Q48-D'],
 ['Q52','Chọn thành phố nhận lịch','R0/Q52R0','TC2/review-1536'],
 ['Q80','Xóa câu nhập chi','R0/Q80-stale-enabled','F1/money-1536-2']
]
const anchors=files=>files.map(a=>'<a href="'+html(a)+'">'+html(a)+'</a>').join(' ')
const rows=baseline.map(r=>{
 const v=current[r.id]
 const tests=[...v.command.matchAll(/-Case ([a-z0-9-]+)/g)].map(m=>m[1])
 const references=proofs(out,v.evidence).artifacts
 const extra=builds.filter(c=>tests.includes(c.name)).map(c=>c.run+'/integration.json')
 const links=[...new Set([...references,...extra])]
 const fields=[['Tái hiện',r.repro],['Lịch sử',r.history],['Đối chứng',v.before],['Nguyên nhân',v.cause],['Quyết định',v.decision],['Sau sửa',v.after],['Phạm vi',v.fixture],['Còn lưu ý',v.risks],['Thành phần',v.change],['Bản thử',v.build],['Kiểm lại',v.command]]
 return '<details data-level="'+r.level+'" data-status="'+v.status+'" id="'+r.id+'"><summary><b>'+r.id+'</b><small>'+r.level+'</small><span>'+html(r.title)+'</span><em>'+r.board+'</em></summary><div class="body"><p>'+html(r.module)+' · '+v.status+'</p><dl>'+fields.map(([k,val])=>'<dt>'+k+'</dt><dd>'+html(val)+'</dd>').join('')+'</dl><div class="files">'+anchors(links)+'</div></div></details>'
}).join('')
const links='<nav><a href="#record">Sổ 96 mã</a><a href="#journeys">Hành trình</a><a href="#photos">Ảnh đối chiếu</a><a href="Q01-Q96.tsv">Tải bảng TSV</a><a href="E1-E7.tsv">Tải 7 hành trình</a></nav>'
const css=`
*{box-sizing:border-box}
body{margin:0;background:#f7f7f3;color:#132e31;font:16px/1.55 system-ui,"Segoe UI",sans-serif}
main{max-width:1100px;padding:24px clamp(16px,5vw,54px) 64px;margin:auto}
h1,h2,h3,p{margin:0}
h1{font-size:clamp(32px,5vw,54px);line-height:1.1;letter-spacing:-.04em;max-width:760px;margin:.45em 0}
h2{font-size:27px;letter-spacing:-.025em;margin:1.5em 0 .55em}
h3{font-size:18px;margin-bottom:6px}
nav,.files,.filters{display:flex;flex-wrap:wrap;gap:8px 18px}
nav{margin:20px 0 36px}
a{color:#006963;text-underline-offset:.22em;text-decoration-thickness:1px}
nav a,.files a{font-size:14px;overflow-wrap:anywhere}
header{border-left:4px solid #e37245;padding-left:18px}
header strong{font-size:14px;color:#984623}
header p,.note,em,small,dt{color:#536767}
.metrics{display:grid;grid-template-columns:repeat(4,1fr);margin-top:26px;border-block:1px solid #c9d4d3}
.metrics div{padding:18px 0}
.metrics span{display:block;font-weight:700;font-size:28px;letter-spacing:-.04em}
details,article{border-bottom:1px solid #d4dedd}
summary{cursor:pointer;display:grid;grid-template-columns:3.4em 3.4em 1fr 2.6em 1em;align-items:baseline;padding:15px 0;gap:4px}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";color:#006963}
details[open]>summary::after{content:"−"}
summary b{color:#006963;font-variant-numeric:tabular-nums}
summary:hover,details[open] summary{color:#994018}
em{font-size:14px;font-style:normal}
details[open]{border-top:2px solid #33766b}
.body{padding:8px 0 24px}
.body p,dt{font-weight:600}
dl{display:grid;grid-template-columns:8em 1fr;gap:10px 16px}
dd{margin:0;overflow-wrap:anywhere}
dt{font-size:14px}
.filters{padding:0 0 10px;gap:8px}
select,input{font:inherit;border:1px solid #b8c8c6;color:inherit;border-radius:10px;background:#fff;padding:10px;min-width:0}
input{flex:1 1 230px}
output{display:block;color:#536767;font-size:14px;padding:4px 0 12px}
article{padding:18px 0}
article p{margin:6px 0}
#journeys article h3 span{color:#006963}
.preview{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:0}
figure{margin:0}
figcaption{font-size:14px;color:#536767;margin-bottom:6px}
img{display:block;max-width:100%;height:auto;max-height:540px;object-fit:contain;border-radius:10px}
[hidden]{display:none}
@media(max-width:650px){
.metrics{grid-template-columns:1fr 1fr}.metrics div{padding:10px 0}
dl{display:block}dt{margin-top:14px}
summary{grid-template-columns:3.4em 1fr 1em;row-gap:0}
summary b{grid-column:1}summary span{grid-column:2;grid-row:1/span 2}
summary small{grid-row:2;grid-column:1}summary em{display:none}
summary::after{grid-column:3;grid-row:1}
.preview{gap:8px}nav{gap:12px}.filters{display:grid;grid-template-columns:minmax(90px,.75fr) minmax(162px,1.25fr)}.filters input{grid-column:1/-1}.filters select{font-size:14px;padding:8px}
}`
const page=`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>TripMate · Đối chiếu QA96</title><style>${css}</style></head>
<body><main><header><strong>TripMate · QA96 · 89353001</strong><h1>Kiểm tra hành trình của người đi du lịch</h1><p>Edge trên Windows · Máy chủ và tài khoản thử cục bộ · Điện thoại mô phỏng</p></header>
<div class="metrics">${Object.entries(audit.byPriority).map(([k,v])=>'<div><span>'+v.verified+'/'+v.count+'</span>'+k+'</div>').join('')}</div>
${links}
<p class="note">Số đạt theo mức gốc. Trong đó ${audit.status['PASS-FIXED']} mục có thay đổi và ${audit.status['PASS-KEPT']} mục được giữ sau khi kiểm lại. Mở từng dòng để xem bằng chứng và giới hạn.</p>
<h2 id="record">Sổ kiểm thử</h2>
<div class="filters"><input type="search" aria-label="Tìm trong sổ" placeholder="Tìm mã, phân hệ, kết quả…"><select aria-label="Mức gốc" id="level"><option value="">Mọi mức</option><option>P1</option><option>P2</option><option>P3</option><option>GIỮ</option></select>
<select id="status" aria-label="Kết quả"><option value="">Mọi kết quả</option>${Object.entries(audit.status).filter(([,n])=>n).map(([s])=>'<option>'+s+'</option>').join('')}</select></div>
<output aria-live="polite"></output><section id="rows">${rows}</section>
<h2 id="journeys">Bảy hành trình xuyên suốt</h2>${journeys.map(j=>'<article><h3><span>'+j.id+' · '+audit.journeys[j.id]+'</span>　'+j.cases+'</h3><p>'+html(j.result)+'</p><p>'+html(j.exception)+'</p><div class="files">'+anchors(proofs(out,j.evidence).artifacts)+'</div></article>').join('')}
<h2 id="photos">Ảnh đối chiếu</h2><p class="note">Các ảnh cùng kích thước trình duyệt. Hai lần chạy có thể khác thời điểm. Mở ảnh để xem nguyên cỡ. Q48 là so sánh hai bố cục thử.</p>
${pairs.map(([id,name,...imgs])=>'<article><h3><a href="#'+id+'">'+id+'</a> · '+name+'</h3><div class="preview">'+imgs.map((path,i)=>'<figure><figcaption>'+(i?'Sau':'Trước')+'</figcaption><a href="'+path+'.png"><img loading="lazy" src="'+path+'.png" alt="'+name+(i?' sau thay đổi':' trước thay đổi')+'"></a></figure>').join('')+'</div></article>').join('')}
<p>Đối chiếu ${p1.length} nhóm ưu tiên và ${Object.keys(audit.boards).length} bảng lựa chọn · <a href="trang-thai.json">Kiểm đếm</a></p>
${links}</main><script>
const one=s=>document.querySelector(s), items=[...document.querySelectorAll('details')];
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replaceAll('đ','d')
const corpus=items.map(d=>norm(d.textContent))
function filter(){
 const q=norm(one('input').value.trim()),l=one('#level').value,s=one('#status').value;
 let n=0;
 items.forEach((d,i)=>{d.hidden=!!((l&&d.dataset.level!==l)||(s&&d.dataset.status!==s)||!corpus[i].includes(q));if(!d.hidden)n++})
 one('output').textContent=n+' / '+items.length+' mục'
}
function jump(){
 const row=items.find(d=>'#'+d.id===location.hash)
 if(row){document.querySelectorAll('.filters > *').forEach(e=>e.value='');filter();row.open=true;row.scrollIntoView()}
}
document.querySelector('.filters').addEventListener('input',filter);window.addEventListener('hashchange',jump)
filter();jump()
</script></body></html>`
writeFileSync(out+'/index.html',page)
