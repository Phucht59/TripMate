// Deterministic QA controls only. No ballots, model or saved image variants.
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {photoIndex} from './isolation.mjs';
import {prepare,evaluate,targets,verifyKey} from './labels.mjs';

const mode=process.argv[2]??'offset';
const controls=photoIndex(mode),sources=[],variants={jpeg480:0,webp240:0,center90:0,center87:0,shift90:0,offset83:0};
let count=0,originalMs=0;
for(const folder of ['./fixtures/','../../apps/web/public/assets/catalog/']){
  const dir=fileURLToPath(new URL(folder,import.meta.url));
  for(const file of (await readdir(dir)).filter(name=>name.endsWith('.webp')).sort()){
    const raw=await readFile(join(dir,file)),alias=String(count++);
    // Give every input a separate pixel key to measure only the near-match path.
    sources.push(folder+file.replace(/-thumb\.webp$/,'.webp'));
    const start=performance.now();
    await controls.add(alias,alias,raw);
    originalMs+=performance.now()-start;
    const {width,height}=await sharp(raw).metadata();
    const dx=Math.round(width*.05),dy=Math.round(height*.05);
    const ex=Math.round(width*.065),ey=Math.round(height*.065);
    const changes={
      offset83:sharp(raw).extract({left:Math.round(width*.12),top:Math.round(height*.05),
        width:Math.round(width*.83),height:Math.round(height*.83)}).resize(480).jpeg({quality:80}),
      center87:sharp(raw).extract({left:ex,top:ey,width:width-2*ex,height:height-2*ey}).resize(480).jpeg({quality:80}),
      shift90:sharp(raw).extract({left:0,top:dy,width:width-2*dx,height:height-2*dy}).resize(480).jpeg({quality:80}),
      jpeg480:sharp(raw).resize(480).jpeg({quality:80}),
      webp240:sharp(raw).resize(240).webp({quality:55}),
      center90:sharp(raw).extract({left:dx,top:dy,width:width-2*dx,height:height-2*dy}).resize(480).jpeg({quality:80}),
    };
    for(const [name,image] of Object.entries(changes)){
      const pair=photoIndex(mode);
      await pair.add('a','a',raw);
      await pair.add('b','b',await image.toBuffer());
      const groups=pair.groups();
      if(groups.get('a')===groups.get('b'))variants[name]++;
    }
  }
}
const groups=controls.groups();
let sameSource=0,otherSource=0,sameLinked=0,otherLinked=0;
for(let i=0;i<count;i++)for(let j=0;j<i;j++){
  const linked=groups.get(String(i))===groups.get(String(j));
  if(sources[i]===sources[j]){sameSource++;if(linked)sameLinked++}
  else{otherSource++;if(linked)otherLinked++}
}
const photos={mode,files:count,originalMs:Math.round(originalMs),sources:new Set(sources).size,sameSource,sameLinked,otherSource,otherLinked,variants,stats:controls.stats};
assert.equal(otherLinked,0);
assert.equal(sameLinked,sameSource);

const dates=['2026-01-01','2026-02-01','2026-03-01'];
const samples=[];
for(const [primary,n] of Object.entries(targets)){
  for(let j=0;j<n;j++){
    const i=samples.length;
    samples.push({id:'s'+i,author:'a'+i,cluster:'c'+i,primary,hard:true,permitted:true,licenseRef:'generated',
      body:Array.from({length:64},(_,k)=>'word'+i+'x'+k).join(' '),date:dates[i%3],photos:[],place:''});
  }
}
const baseline=samples.length;
for(let i=0;i<30;i++){
  const original=samples[i];
  const copy={...original,id:'copy'+i,author:'other'+i,cluster:'new'+i,
    date:dates[(i+1)%3],body:original.body+' Một ngày mới'};
  samples.push(copy,{...copy,id:'neighbor'+i,cluster:'neighbor'+i,body:'Bài khác cùng tác giả'});
}
const before=performance.now();
const key=prepare({trainEnd:'2026-01-31',validationEnd:'2026-02-28',samples});
verifyKey(key);
const status=evaluate(key.kept,[],[]);
assert.equal(key.excluded.length,90);
assert.equal(key.isolation.excludedComponents,30);
assert.deepEqual(key.kept.map(row=>row.source),samples.slice(30,baseline).map(row=>row.id));
assert.equal(status.resolved,0);
assert.equal(status.pending.length,baseline-30);
const text={baseline,withControls:samples.length,...key.isolation,excluded:key.excluded.length,kept:key.kept.length,
  unreviewed:status.pendingReasons.unreviewed,elapsedMs:Math.round(performance.now()-before)};
console.log(JSON.stringify({synthetic:true,independentLabels:0,photos,text},null,2));
