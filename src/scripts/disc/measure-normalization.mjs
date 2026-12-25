// Compare two containers with identical decoded pixels. Never consume user content.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import sharp from 'sharp';
import {hash} from './pack.mjs';
import {inspect,preprocess} from '../../services/api/src/disc/photos.ts';
import {encoder} from './encoder.mjs';
import {analyse} from '../../services/api/src/disc/evidence.ts';
const catalog=new URL('../../apps/web/public/assets/catalog/',import.meta.url);
const fixtures=new URL('./fixtures/',import.meta.url);
const names=new Set(JSON.parse(await readFile(process.argv[2],'utf8')).samples.flatMap(x=>x.photos));
const local=new Set(await readdir(fixtures));
const stats=['fast','slower','decoded'].map(mode=>({mode,mismatches:0,elapsed:[]}));
const runtime=encoder(),comparison=[];
let sourceBytes=0,copyBytes=0,observed=0,measured=0;
const resize=(img,fastShrinkOnLoad)=>img.resize(224,224,{fit:'fill',kernel:'linear',fastShrinkOnLoad})
  .removeAlpha().toColourspace('srgb').png().toBuffer();
const transform=async(source,mode)=>{
  if(mode!=='decoded')return resize(sharp(source),mode==='fast');
  const {data,info}=await sharp(source).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  return resize(sharp(data,{raw:info}),false);
};
try{
  for(const name of names){
    assert(/^[\w-]+\.webp$/.test(name));
    const a=await readFile(new URL(name,local.has(name)?fixtures:catalog));
    const b=await sharp(a).rotate().webp({lossless:true,effort:1}).toBuffer();
    const pixels=async bytes=>hash(await sharp(bytes).raw().toBuffer());
    assert.equal(await pixels(a),await pixels(b));
    sourceBytes+=a.length;copyBytes+=b.length;
    const sample=[];
    for(const row of measured%2?[...stats].reverse():stats){
      const start=performance.now();
      const x=await transform(a,row.mode);
      row.elapsed.push(performance.now()-start);
      const y=await transform(b,row.mode);
      if(!x.equals(y))row.mismatches++;
      if(name==='da-lat.webp')sample.push({mode:row.mode,x,y});
    }
    const frameA=await inspect(a),frameB=await inspect(b);
    if(!frameA.thumbnail.equals(frameB.thumbnail))observed++;
    if(name==='da-lat.webp'){
      const measurements=async thumb=>{
        const {thumbnail,...rest}=await inspect(thumb);
        const [semantic]=await runtime.encode([thumb]);
        const result=analyse({body:'Đẹp quá',photos:[{id:'1',...rest,semantic}],places:[],kind:'post'});
        return {q:result.q,state:result.state,travel:semantic.travel};
      };
      for(const {mode,x,y} of sample)comparison.push({mode,original:await measurements(x),copy:await measurements(y)});
    }
    measured++;
  }
}finally{await runtime.close()}
console.log(JSON.stringify({preprocess,measured,sourceBytes,copyBytes,observed,comparison,
  modes:stats.map(({mode,mismatches,elapsed})=>({mode,mismatches,medianMs:+elapsed.sort((a,b)=>a-b)[Math.floor(measured/2)].toFixed(3)}))},null,2));
