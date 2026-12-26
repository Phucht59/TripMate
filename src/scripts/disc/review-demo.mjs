// Rehearse the complete workflow with licensed project images. Never generate human votes.
import {mkdir,copyFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
// Load modules that read the pilot catalog only after selecting the local fixture configuration.
process.env.TRIPMATE_PILOT_PLACES='on';
const {run}=await import('./benchmark.mjs');
const {pack,save}=await import('./pack.mjs');
const {evaluate,verifyKey}=await import('./labels.mjs');

const cases=[
  ['personal','Có em rồi thì đi đâu cũng được','Đà Lạt','da-lat','composition-1 composition-2 composition-3 composition-4 composition-5'],
  ['emotion','Lần đầu cùng nhau thức dậy lúc 4h','Tà Xùa','','ta-xua'],
  ['food','35k mà ngon hết nước chấm','Huế','','hue'],
  ['landscape','🌊','Phú Quốc','bai-sao','bai-sao'],
  ['landscape','Biển sáng ở Bãi Sao. Nhiều chặng từ Hội An đến Phú Quốc. Nên đi bộ ra chợ lúc 6h, hỏi giá trước khi ăn sáng rồi ghé quán cà phê.','Phú Quốc','hoi-an bai-sao','composition-1 composition-2 bai-sao hai-cafe coffee'],
  ['spam','Inbox chốt đơn mua tour, giảm giá ngay hôm nay!','Đà Lạt','cau-dat','cau-dat'],
  ['ambiguous','🌊','Đà Lạt','da-lat','bai-sao'],
  ['emotion','🌅','Đà Lạt','da-lat','m6-morning'],
  ['place','Lần đầu đi tàu ở ga Đà Lạt. Nên hỏi giờ trước khi ra ga lúc 7h.','Đà Lạt','ga-da-lat','ga-da-lat'],
  ['place','Đi bộ tham quan Đại Nội Huế lúc 8h, nên mang theo nước.','Huế','dai-noi','dai-noi'],
  ['food','Ăn sáng với cao lầu ở Hội An, nên đi sớm trước 7h.','Hội An','hoi-an-cho','m6-cao-lau'],
  ['landscape','San may Da Lat luc 5h, nho mang ao khoac.','Đà Lạt','cau-dat','cau-dat'],
  ['landscape','Bình minh trên vịnh. Đi thuyền vào buổi sáng.','Hạ Long','ha-long','m6-boat m6-rock ha-long'],
  ['emotion','Lúc trời vừa lên đèn','Hội An','hoi-an','hoi-an-evening'],
  ['place','Nên đi bộ ở phố cổ Hội An, mình ghé chùa Cầu buổi sáng.','Hội An','hoi-an-chua-cau','hoi-an-chua-cau'],
  ['notice','Đường đang sửa, nhớ hỏi trước khi đến.','','',''],
  ['place','Chùa Thiên Mụ, ghé thăm lúc 8h.','Huế','thien-mu','thien-mu'],
  ['food','Chả mực ăn sáng ở Hạ Long, nên hỏi giá trước.','Hạ Long','ha-long','m6-cha-muc'],
  ['ambiguous','Đẹp quá','','','da-lat'],
  ['landscape','Sơn Trà một chiều ngắm biển, nên đi sớm.','Đà Nẵng','son-tra','son-tra'],
  ['food','Cà phê phin buổi sáng, nên hỏi giá trước khi gọi.','','','coffee'],
  ['place','Đi bộ thăm di tích Hỏa Lò lúc 8h, nên dành cả buổi sáng.','Hà Nội','hoa-lo','hoa-lo'],
  ['place','Kiến trúc Dinh Độc Lập, nên đi bộ tham quan từ 8h.','TP. Hồ Chí Minh','dinh-doc-lap','dinh-doc-lap'],
  ['ambiguous','Góc quen','','','hoi-an'],
  ['place','Nên ghé chợ Hội An lúc 6h rồi đi bộ dọc sông.','Hội An','hoi-an-cho','hoi-an-cho m6-thu-bon'],
];
// Append-only text cases. Keep the original 25, media and opaque split unchanged.
const extended=process.env.TRIPMATE_DISC_SELECTIVE==='on';
if(extended)cases.push(
  ['food','Banh mi chay Hoi An luc 6h. Nen hoi nuoc sot truoc khi mua.','Hội An','hoi-an',''],
  ['spam','Nên đặt tour ngay, inbox nhận mã giảm giá phố cổ.','Hội An','hoi-an',''],
  ['ambiguous','Đà Lạt, biển ngay tại Đà Lạt, bãi biển ở Đà Lạt.','Đà Lạt','da-lat',''],
  ['emotion','Tôi trở lại để nghe tiếng mái chèo. Bình minh trên vịnh vắng hơn mình nhớ.','Hạ Long','ha-long',''],
  ['notice','Cầu đang sửa, không rõ khi nào mở lại.','Huế','dai-noi',''],
  ['place','Không nên mua tour ngay ở bến tàu. Hạ Long lúc 7h, nên hỏi giờ tàu về.','Hạ Long','ha-long',''],
);
const split=s=>s?s.split(' '):[];
const samples=cases.map(([primary,body,place,places,files],i)=>({
  id:'demo'+i,author:'owner'+i,cluster:'group'+i,primary,body,place,date:'2026-03-01',hard:[0,1,4,6].includes(i),
  placeIds:split(places),photos:split(files).map(f=>f+'.webp'),lockCover:i!==4,permitted:true,licenseRef:'local-credits',
}));
const root=fileURLToPath(new URL('../../.local/',import.meta.url));
const name=process.argv[2]??'disc-review';
if(!/^[a-zA-Z0-9_-]+$/.test(name))throw Error('use a new local directory name');
const folder=join(root,name),originals=join(folder,'originals'),set=join(folder,'set');
await mkdir(root,{recursive:true});
await mkdir(folder);await mkdir(originals);
for(const photo of new Set(samples.flatMap(x=>x.photos))){
  const dir=/^(?:composition-|hue\.|ta-xua\.|coffee\.)/.test(photo)?'fixtures/':'../../apps/web/public/assets/catalog/';
  await copyFile(new URL(dir+photo,import.meta.url),join(originals,photo));
}
const dataset={trainEnd:'2026-01-31',validationEnd:'2026-02-28',samples};
await save(join(folder,'corpus.json'),dataset);
const preparation=await pack(dataset,originals,set);
const stats=await run(set,'comparison',false);
const read=async name=>JSON.parse(await readFile(join(set,'private',name),'utf8'));
const key=await read('key.json'),{kept}=key;
const lists=await read('comparison/rankings.json');
const status=evaluate(kept,[],lists,verifyKey(key));
assert.equal(status.resolved,0);
assert.equal(status.pending.length,samples.length);
assert.equal(stats.testSamples,samples.length);
assert.equal(lists.length,extended?6:5);
for(const list of lists)assert.deepEqual(list.eligible,lists[0].eligible);
const compare=Object.fromEntries(lists.map(l=>[l.mode,l.items.map(x=>({index:kept.findIndex(k=>k.id===x.id),cover:x.cover}))]));
const report={synthetic:true,independentLabels:0,reviewSamples:preparation.kept,uniqueFiles:preparation.photos,
  isolation:preparation.isolation,pendingReasons:status.pendingReasons,stats,compare};
assert(!compare.B.some(x=>[0,5,6].includes(x.index)));
assert(compare.B.some(x=>x.index===1));
assert(compare.B.some(x=>x.index===2));
await save(join(set,'private','comparison','pending.json'),status);
await save(join(folder,'demo-report.json'),report);
console.log('Prepared offline set',folder,JSON.stringify(stats));
