import {expect,it} from 'vitest';
import sharp from 'sharp';
import {analysePhotos,canReuse} from '../src/disc/photos.ts';
const frame=(light:number)=>sharp({create:{width:256,height:256,channels:3,background:{r:light,g:light,b:light}}}).webp().toBuffer();
const model={version:'test',encode:async(images:Buffer[])=>images.map(()=>({
  model:'test',scene:'unknown',travel:.5,personal:.25,commercial:.25,confidence:0,
}))};
it('K18 does not redownload exact or visually redundant frames after caption-only edits',async()=>{
  const a=await frame(100),b=await frame(102);
  const entries=[{id:'1',checksum:'a',load:async()=>a},{id:'2',checksum:'a',load:async()=>a},{id:'3',checksum:'b',load:async()=>b}];
  const first=await analysePhotos(entries,[],model);
  expect(first.attempted).toBe(1);
  expect(first.bytes).toBe(a.length+b.length);
  expect(first.results[2].semantic).toBeUndefined();
  expect(canReuse(entries[2],entries.slice(0,2),first.results,model.version)).toBe(true);
  const again=await analysePhotos(entries,first.results,model);
  expect(again.bytes).toBe(0);
  expect(again.attempted).toBe(0);
  expect(again.reused).toBe(3);
  const only=await analysePhotos([entries[2]],first.results,model);
  expect(only.attempted).toBe(1);
  expect(only.results[0].semantic?.model).toEqual('test');
});
it('K18 does not mark failed or outdated encodings as reusable',async()=>{
  const a=await frame(120);
  const entry={id:'1',checksum:'a',load:async()=>a};
  const failure=await analysePhotos([entry],[],{version:'test',encode:async()=>{throw Error('failed')}});
  expect(failure.partial).toBe(true);
  expect(canReuse(entry,[],failure.results,model.version)).toBe(false);
  const success=await analysePhotos([entry],failure.results,model);
  expect(success.attempted).toBe(1);
  expect(canReuse(entry,[],success.results,'other')).toBe(false);
});

it('K18 gives identical thumbnails to identical decoded pixels in two WebP encodings',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {inspect}=await import('../src/disc/photos.ts');
  const original=await readFile(new URL('../../../apps/web/public/assets/catalog/da-lat.webp',import.meta.url));
  const encoded=await sharp(original).webp({lossless:true,effort:1}).toBuffer();
  expect((await sharp(original).raw().toBuffer()).equals(await sharp(encoded).raw().toBuffer())).toBe(true);
  const a=await inspect(original),b=await inspect(encoded);
  expect(a.thumbnail.equals(b.thumbnail)).toBe(true);
  expect(a.hash).toBe(b.hash);
});
