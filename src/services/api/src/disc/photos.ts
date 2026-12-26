import {cropSketch,meanColor} from './crops.ts';
import type {Photo} from './evidence.ts';
import {distance,preprocess} from './evidence.ts';

export type Encoder=(photos:Buffer[])=>Promise<NonNullable<Photo['semantic']>[]>;
export type Stored=Photo & {cropKey?:string;checksum:string;preprocess:string};
export {preprocess};
export async function inspect(bytes:Buffer){
  const {default:sharp}=await import('sharp');
  const source=sharp(bytes,{limitInputPixels:16000000,animated:false});
  // A decoder's native shrink may differ across containers with identical
  // pixels. Decode one bounded frame to RGB first, then apply the same kernel.
  const {data,info}=await source.removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  const {width,height}=info;
  const thumbnail=await sharp(data,{raw:info}).resize(224,224,{fit:'fill',kernel:'linear'}).png().toBuffer();
  const gray=await sharp(thumbnail).greyscale().raw().toBuffer();
  let contrast=0,midtones=0;
  for(let i=0;i<gray.length;i++){
    if(gray[i]>15 && gray[i]<241)midtones++;
    if(i%224)contrast+=Math.abs(gray[i]-gray[i-1]);
  }
  const tiny=await sharp(thumbnail).resize(9,8,{fit:'fill'}).greyscale().raw().toBuffer();
  let hash='';
  for(let y=0;y<8;y++){
    let byte=0;
    for(let x=0;x<8;x++)byte=byte*2+Number(tiny[y*9+x]>tiny[y*9+x+1]);
    hash+=byte.toString(16).padStart(2,'0');
  }
  const cropKey=cropSketch(gray,meanColor(data,width,height));
  return {thumbnail,hash,...(cropKey?{cropKey}:{}),clarity:Math.min(1,contrast/gray.length/7),light:midtones/gray.length,
    shape:Math.min(1,Math.min(width,height)/Math.max(width,height)*1.65)};
}

type Asset={checksum:string};
export function canReuse(entry:Asset,earlier:Asset[],prior:Stored[],version?:string){
  const cached=prior.find(p=>p.checksum===entry.checksum && p.preprocess===preprocess);
  if(!cached)return false;
  if(!version || cached.semantic?.model===version)return true;
  // A redundant frame has its own measurements but no inferred label.
  // It becomes eligible again if the earlier representative disappears.
  return prior.some(p=>p.preprocess===preprocess && p.semantic?.model===version &&
    earlier.some(e=>e.checksum===p.checksum) && distance(p.hash,cached.hash)<=4);
}
export async function analysePhotos(
  entries:{id:string;checksum:string;load:()=>Promise<Buffer>}[],prior:Stored[],
  model?:{version:string;encode:Encoder}
){
  const work:{row:Stored;thumb:Buffer}[]=[];
  const results:Stored[]=[];
  let bytes=0,reused=0;
  for(const entry of entries){
    const repeated=results.find(p=>p.checksum===entry.checksum);
    const cached=repeated??prior.find(p=>p.checksum===entry.checksum && p.preprocess===preprocess);
    if(cached && (repeated || canReuse(entry,results,prior,model?.version))){
      const copy={...cached,id:entry.id};
      results.push(copy);reused++;
      continue;
    }
    const raw=await entry.load();
    bytes+=raw.length;
    const {thumbnail,...measure}=await inspect(raw);
    const row={id:entry.id,checksum:entry.checksum,preprocess,...measure};
    if(model && !results.some(p=>p.semantic?.model===model.version && distance(p.hash,row.hash)<=4) &&
        !work.some(w=>distance(w.row.hash,row.hash)<=4))work.push({row,thumb:thumbnail});
    results.push(row);
  }
  let partial=false;
  if(model && work.length){
    try{
      const rows=await model.encode(work.map(w=>w.thumb));
      if(rows.length!==work.length || rows.some(r=>r.model!==model.version))throw new Error('model-version');
      work.forEach((w,i)=>{w.row.semantic=rows[i]});
      for(const r of results){
        const same=work.find(w=>w.row.checksum===r.checksum);
        if(same)r.semantic=same.row.semantic;
      }
    }catch{partial=true}
  }
  return {results,bytes,reused,attempted:work.length,partial};
}
