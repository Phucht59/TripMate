import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,readdir,access} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import sharp from 'sharp';
import {pack,hash,loadAsset} from './pack.mjs';

test('blind package strips metadata, drops renamed images crossing time, refuses unsafe inputs and overwrites',async()=>{
  const root=await mkdtemp(join(tmpdir(),'tripmate-review-'));
  const out=join(root,'set');
  const body='Sương trên đồi';
  const input={id:'source',author:'identity',cluster:'one',hard:false,primary:'emotion',body,place:'Tà Xùa',
    permitted:true,licenseRef:'approved',date:'2026-03-02',photos:['reveal.webp']};
  const data={trainEnd:'2026-01-31',validationEnd:'2026-02-28',samples:[input,
    {...input,id:'other',author:'other',cluster:'two',date:'2026-01-02',photos:['renamed.webp']},
    {...input,id:'safe',author:'third',cluster:'three',photos:['unblinded.webp']}]};
  const source=await readFile(new URL('./fixtures/ta-xua.webp',import.meta.url));
  const clean=await readFile(new URL('./fixtures/hue.webp',import.meta.url));
  await writeFile(join(root,'reveal.webp'),source);
  await writeFile(join(root,'renamed.webp'),source);
  await writeFile(join(root,'unblinded.webp'),await sharp(clean).withMetadata().webp({lossless:true}).toBuffer());
  assert.deepEqual(await loadAsset(root,'reveal.webp'),source);
  await assert.rejects(loadAsset(root,'../file.png'),/invalid/);
  await assert.rejects(pack({...data,samples:[{...input,permitted:false}]},root,out));
  await assert.rejects(access(out));
  await writeFile(join(root,'same.png'),await sharp(source).png().toBuffer());
  data.samples.push({...input,id:'copy',author:'fourth',cluster:'four',photos:['same.png']});
  await assert.rejects(pack({...data,samples:[{...input,photos:['reveal.webp','same.png']}]},root,out),/lockCover/);
  const counts=await pack(data,root,out);
  assert.equal(counts.excluded,3);
  const blind=await readFile(join(out,'blind','set.blind.json'),'utf8');
  assert(!/unblinded|identity|third|approved|primary|emotion|author|test|score/i.test(blind));
  const key=JSON.parse(await readFile(join(out,'private','key.json'),'utf8'));
  const files=await readdir(join(out,'blind','images'));
  assert.equal(files.length,1);assert.equal(files[0],JSON.parse(blind)[0].photos[0]);
  const bytes=await readFile(join(out,'blind','images',files[0]));
  assert.equal(hash(bytes),key.images[files[0]]);
  assert.deepEqual(JSON.parse(blind)[0].checksums,[hash(bytes)]);
  const meta=await sharp(bytes).metadata();
  assert.equal(meta.exif,undefined);assert.equal(meta.xmp,undefined);
  await assert.rejects(pack(data,root,out),/EEXIST/);
});

test('rescaled compressed images are linked across time without linking unrelated content',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'tripmate-resize-'));
  const image=await readFile(new URL('./fixtures/ta-xua.webp',import.meta.url));
  await writeFile(join(dir,'original.webp'),image);
  await writeFile(join(dir,'smaller.jpg'),await sharp(image).resize(480).jpeg({quality:80}).toBuffer());
  await writeFile(join(dir,'different.webp'),await readFile(new URL('./fixtures/hue.webp',import.meta.url)));
  const rows=['original.webp','smaller.jpg','different.webp'].map((file,i)=>({
    id:'sample'+i,author:'owner'+i,cluster:'group'+i,hard:false,primary:'place',body:'Một ngày',place:'',
    permitted:true,licenseRef:'demo',date:i?'2026-03-10':'2026-01-15',photos:[file]}));
  const out=join(dir,'set');
  const counts=await pack({trainEnd:'2026-01-31',validationEnd:'2026-02-28',samples:rows},dir,out);
  assert.equal(counts.excluded,2);
  const key=JSON.parse(await readFile(join(out,'private','key.json'),'utf8'));
  assert.deepEqual(key.excluded,['sample0','sample1']);
  assert.equal(key.kept[0].source,'sample2');
  assert.equal(Object.keys(key.photoGroups).length,1);
  const blind=await readFile(join(out,'blind','set.blind.json'),'utf8');
  assert(!/photoGroups|owner|cluster|original|smaller|different|sample/.test(blind));
});

test('an approved photo and its central crop cannot span two time windows in either order',async()=>{
  const {photoIndex}=await import('./isolation.mjs');
  const raw=await readFile(new URL('./fixtures/ta-xua.webp',import.meta.url));
  const {width,height}=await sharp(raw).metadata();
  const dx=Math.round(width*.05),dy=Math.round(height*.05);
  const crop=await sharp(raw).extract({left:dx,top:dy,width:width-2*dx,height:height-2*dy}).resize(480).jpeg().toBuffer();
  for(const [a,b] of [[raw,crop],[crop,raw]]){
    const index=photoIndex();
    await index.add('a','a',a);await index.add('b','b',b);
    const groups=index.groups();
    assert.equal(groups.get('a'),groups.get('b'));
  }
});
