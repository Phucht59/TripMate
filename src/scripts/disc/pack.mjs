// Prepare a blind, offline review set without sharing the answer key.
import {readFile,writeFile,mkdir,lstat,realpath,copyFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
import {photoIndex} from './isolation.mjs';
import {prepare,corpus} from './labels.mjs';

export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export const save=(path,data)=>writeFile(path,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
async function pixels(image,record){
  const {data,info}=await image.toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true});
  if(record)record(createHash('sha256').update(info.width+'x'+info.height+'|').update(data).digest('hex'));
}
export async function loadAsset(root,name,record){
  if(!/^[A-Za-z0-9_-]+\.(webp|png|jpg|jpeg)$/.test(name))throw Error('invalid image name');
  const path=resolve(root,name);
  const info=await lstat(path);
  if(!info.isFile() || info.size>12*1024*1024 || dirname(await realpath(path))!==await realpath(root))throw Error('invalid local asset');
  const bytes=await readFile(path);
  const image=sharp(bytes,{limitInputPixels:16_000_000,failOn:'error'});
  const metadata=await image.metadata();
  if(!['jpeg','png','webp'].includes(metadata.format) || (metadata.pages??1)!==1)throw Error('expected a single approved still image');
  // A simple WebP has exactly one image chunk, no metadata sections.
  // Check the container boundary and require a successful pixel decode.
  if(metadata.format==='webp' && bytes.length>=20 && bytes.readUInt32LE(4)+8===bytes.length &&
     ['VP8 ','VP8L'].includes(bytes.toString('latin1',12,16)) && !metadata.exif && !metadata.xmp && !metadata.icc && !metadata.iptc){
    const n=bytes.readUInt32LE(16);
    if(20+n+(n%2)===bytes.length && (n%2===0 || bytes.at(-1)===0)){
      await pixels(image,record);
      return bytes;
    }
  }
  // Normalize the orientation and strip embedded metadata for both reviewer and model.
  const cleaned=await image.rotate().webp({lossless:true,effort:1}).toBuffer();
  if(record)await pixels(sharp(cleaned),record);
  return cleaned;
}
export async function pack(raw,root,out){
  const data=corpus.parse(raw);
  for(const row of data.samples){
    if(row.guide && (row.photos.length || row.placeIds?.length))throw Error('guide expects itinerary references only');
    if(row.photos.length>1 && row.lockCover===undefined)throw Error('specify album lockCover');
  }
  const aliases=new Map(),checks=new Map(),pixelKeys=new Map(),names=new Set(data.samples.flatMap(x=>x.photos));
  if(names.size!==new Set([...names].map(n=>n.toLowerCase())).size)throw Error('ambiguous filename case');
  const index=photoIndex();
  for(const name of names){
    const alias=randomUUID()+'.webp';
    aliases.set(name,alias);
    const bytes=await loadAsset(root,name,key=>pixelKeys.set(alias,key));
    checks.set(alias,hash(bytes));
    await index.add(alias,pixelKeys.get(alias),bytes);
  }
  const photoGroups=index.groups();
  const {blind,...key}=prepare({...data,samples:data.samples.map(x=>({...x,photos:x.photos.map(n=>aliases.get(n))}))},randomUUID,photoGroups);
  if(!blind.length)throw Error('no isolated samples remain');
  const used=new Set(blind.flatMap(x=>x.photos));
  const dir=join(out,'blind'),assets=join(dir,'images'),internal=join(out,'private');
  await mkdir(out,{mode:0o700});
  await mkdir(internal,{mode:0o700});await mkdir(dir,{mode:0o700});await mkdir(assets,{mode:0o700});
  for(const [name,alias] of aliases){
    if(!used.has(alias))continue;
    const bytes=await loadAsset(root,name);
    if(hash(bytes)!==checks.get(alias))throw Error('image changed while preparing');
    await writeFile(join(assets,alias),bytes,{flag:'wx',mode:0o600});
  }
  key.images=Object.fromEntries([...checks].filter(([name])=>used.has(name)));
  key.pixelKeys=Object.fromEntries([...pixelKeys].filter(([name])=>used.has(name)));
  key.photoGroups=Object.fromEntries([...photoGroups].filter(([name])=>used.has(name)));
  key.isolation.photos=index.stats;
  key.corpusHash=hash(JSON.stringify(data));
  key.trainEnd=data.trainEnd;key.validationEnd=data.validationEnd;
  await save(join(internal,'key.json'),key);
  await copyFile(new URL('./label.html',import.meta.url),join(dir,'label.html'));
  await save(join(dir,'set.blind.json'),blind.map(row=>({...row,checksums:row.photos.map(name=>key.images[name])})));
  return {kept:key.kept.length,excluded:key.excluded.length,photos:used.size,classes:key.counts,isolation:key.isolation};
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,root,out]=process.argv.slice(2);
  if(!out)throw Error('pack.mjs corpus.json approved-images new-directory');
  console.log(await pack(JSON.parse(await readFile(file,'utf8')),root,out));
}
