// Compare spacing on permitted local photos, using independent pairs per transformation.
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {meanColor,cropSketch,readSketch,cropDistance,visualKey,similarCover} from '../../services/api/src/disc/crops.ts';
import {inspect} from '../../services/api/src/disc/photos.ts';
import {distance} from '../../services/api/src/disc/evidence.ts';
import {diversify} from '../../services/api/src/disc/rank.ts';

const photos=[],timings=[];
const seed=Number(process.argv[2]??101331);
assert(Number.isInteger(seed)&&seed>0&&seed<2147483647);
let rng=seed;
const random=()=>((rng=rng*16807%2147483647)-1)/2147483646;
async function add(source,kind,bytes){
  const {hash,cropKey,thumbnail}=await inspect(bytes);
  const key=readSketch(cropKey);
  if(kind==='original'){
    const {data,info}=await sharp(bytes).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
    const raw=await sharp(thumbnail).greyscale().raw().toBuffer();
    for(let n=0;n<13;n++){
      const t=performance.now();
      const result=cropSketch(raw,meanColor(data,info.width,info.height));
      if(n>=3)timings.push(performance.now()-t);
      assert.equal(result,cropKey);
    }
  }
  photos.push({source,kind,hash,cropKey,key});
}
for(const path of ['./fixtures/','../../apps/web/public/assets/catalog/']){
  const dir=new URL(path,import.meta.url);
  for(const name of (await readdir(dir)).filter(s=>s.endsWith('.webp')&&!s.includes('-thumb')).sort()){
    const raw=await readFile(new URL(name,dir));
    await add(name,'original',raw);
    const {width:w,height:h}=await sharp(raw).metadata();
    const ranges=[['center90',.9,.5,.5],['center80',.8,.5,.5],['shift90',.9,0,.5],['offset83',.83,.7,.3],
      ['random',.74+random()*.22,random(),random()],['random',.74+random()*.22,random(),random()],
      ['random',.74+random()*.22,random(),random()],['random',.74+random()*.22,random(),random()]];
    for(const [kind,scale,x,y] of ranges){
      const width=Math.round(w*scale),height=Math.round(h*scale);
      const cut={width,height,left:Math.round((w-width)*x),top:Math.round((h-height)*y)};
      await add(name,kind,await sharp(raw).extract(cut).resize(480).jpeg({quality:80}).toBuffer());
    }
    if(process.argv[2])for(let i=0;i<4;i++){
      const width=Math.round(w*(.68+random()*.31)),height=Math.round(h*(.68+random()*.31));
      const cut={width,height,left:Math.round((w-width)*random()),top:Math.round((h-height)*random())};
      await add(name,'aspectAndLight',await sharp(raw).extract(cut).resize(360)
        .modulate({brightness:.92+.16*random()}).webp({quality:65}).toBuffer());
    }
    if(path!=='./fixtures/')await add(name,'thumb',await readFile(new URL(name.replace('.webp','-thumb.webp'),dir)));
  }
}
const pairs={};
for(let i=0;i<photos.length;i++)for(let j=0;j<i;j++){
  const a=photos[j],b=photos[i];
  const group=a.source!==b.source?'otherSources':a.kind==='original'?b.kind:'twoVariants';
  const m=pairs[group]??={total:0,base:0,selected:0,plus1:0,plus2:0,plus3:0,plus4:0};
  m.total++;
  const d=distance(a.hash,b.hash);
  const base=d<9;
  const close=cropDistance(a.key,b.key);
  const ac=visualKey(a.hash,a.cropKey),bc=visualKey(b.hash,b.cropKey);
  const selected=similarCover(ac,bc);
  assert.equal(selected,similarCover(bc,ac));
  assert.equal(selected,base||d<=22 && close<=3);
  if(selected)m.selected++;
  if(base)m.base++;
  for(let k=1;k<=4;k++)if(base||close<=k)m['plus'+k]++;
  for(const max of [18,22,26,30]){
    const field='max'+max;
    m[field]??=0;
    if(base||d<=max && close<=3)m[field]++;
  }
}
function stats(sample){
  const sorted=sample.sort((a,b)=>a-b);
  return {runs:sorted.length,medianMs:+sorted[Math.floor(sorted.length*.5)].toFixed(4),
    p95Ms:+sorted[Math.ceil(sorted.length*.95)-1].toFixed(4)};
}
const viewer={version:0,personalized:false,prefer:[],hidden:[],less:[],authors:[]};
function trial(size){
  const source=photos.filter(p=>['original','center80','offset83','shift90'].includes(p.kind)).slice(0,size);
  const items=source.map(({hash,cropKey},i)=>({kind:'post',type:'story',id:String(i),author:'u'+i,quality:98-i,
    topics:['Trải nghiệm'],createdAt:5,hash,cropKey}));
  const counts=[0,0],elapsed=[[],[]];
  for(let n=0;n<45;n++)for(const mode of n%2?[1,0]:[0,1]){
    process.env.TRIPMATE_DISC_CROPS=mode?'on':'off';
    const t=performance.now();
    const ranked=diversify(items,viewer,'crops',10);
    const ms=performance.now()-t;
    assert.equal(ranked.length,size);
    if(n>=5)elapsed[mode].push(ms);
    const family=ranked.map(row=>source[Number(row.item.id)].source);
    counts[mode]=family.filter((name,i)=>name===family[i-1]).length;
  }
  assert(counts[1]<counts[0]);
  return {size,candidateBytes:items.reduce((s,c)=>s+(c.cropKey?JSON.stringify({cropKey:c.cropKey}).length-1:0),0),
    off:{adjacent:counts[0],...stats(elapsed[0])},on:{adjacent:counts[1],...stats(elapsed[1])}};
}
console.log(JSON.stringify({seed,synthetic:true,node:process.version,files:photos.length,
  sources:new Set(photos.map(p=>p.source)).size,skipped:photos.filter(p=>!p.key).length,
  extraction:stats(timings),pairs,trials:[trial(48),trial(80)]},null,2));
