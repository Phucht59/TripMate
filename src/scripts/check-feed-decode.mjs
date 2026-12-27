// Compare cold storage reads in one process, without real credentials, network or Firestore.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import sharp from 'sharp';

delete process.env.VERCEL;
delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.invalid';
process.env.TRIPMATE_MEDIA_SUPABASE_KEY='fixture';
process.env.TRIPMATE_MEDIA_BUCKET='fixture';
let source,downloads=0;
globalThis.fetch=async url=>{
  assert.equal(new URL(url).hostname,'storage.invalid');
  downloads++;
  return new Response(source,{headers:{'content-type':'image/webp'}});
};
const url=new URL('../services/api/src/media.ts',import.meta.url);
const original=execFileSync('git',['show','b7c8d04:src/services/api/src/media.ts'],{encoding:'utf8'});
const hook=registerHooks({load(id,context,next){
  if(id===url.href+'?prior')return {format:'module-typescript',source:original,shortCircuit:true};
  return next(id,context);
}});
const versions=[await import(url.href+'?prior'),await import(url)];
hook.deregister();
const quantiles=values=>{
  const sorted=values.slice().sort((a,b)=>a-b);
  return [.5,.9,1].map(q=>Math.round(sorted[Math.ceil(q*sorted.length)-1]*10)/10);
};
for(const name of ['dai-noi','hoi-an','son-tra']){
  source=await readFile('apps/web/public/assets/catalog/'+name+'.webp');
  const row={postId:'post',bytes:source.length,sha256:createHash('sha256').update(source).digest('hex')};
  const db={doc:()=>({get:async()=>({data:()=>row})})};
  const times=[[],[]];
  const expected=[];
  for(let n=0;n<14;n++){
    for(const index of n%2?[1,0]:[0,1]){
      const id=name+'-'+n;
      const read=()=>versions[index].readAttachedMedia(db,id,'post',undefined,true,true);
      const count=downloads;
      const start=performance.now();
      const {bytes,preview,waited}=await read();
      const ms=performance.now()-start;
      if(n>=2)times[index].push(ms);
      assert(waited);
      assert(source.equals(bytes));
      assert.equal(!!preview,index===1||name!=='son-tra');
      expected[index]??=preview??bytes;
      assert(expected[index].equals(preview??bytes));
      const hit=await read();
      assert(!hit.waited);
      assert(expected[index].equals(hit.preview??hit.bytes));
      assert.equal(downloads-count,1);
    }
  }
  const {width,height}=await sharp(expected[1]).metadata();
  assert.equal(width,840);
  assert(expected[1].length<expected[0].length);
  console.log(name,width,height,expected.map(file=>file.length),'n',times[0].length,'p50/p90/max',times.map(quantiles));
}

// Both request orders must share the transfer but never the representation.
const cover=await readFile('apps/web/public/assets/catalog/dai-noi.webp');
for(const api of versions){
  source=cover;
  let row;
  const db={doc:()=>({get:async()=>({data:()=>row})})};
  const setRow=bytes=>{row={postId:'post',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}};
  setRow(cover);
  const read=(id,compact,shared=true)=>api.readAttachedMedia(db,id,'post',undefined,shared,compact);
  for(const first of [true,false]){
    const id='mixed-'+first,count=downloads;
    const pair=await Promise.all([read(id,first),read(id,!first)]);
    const [small,full]=first?pair:pair.reverse();
    assert(small.waited && full.waited && small.preview && !full.preview);
    assert(full.bytes.equals(source) && small.bytes.equals(source));
    assert.equal(downloads-count,1);
    assert(!(await read(id,false)).preview);
    assert((await read(id,true)).preview.equals(small.preview));
    assert.equal(downloads-count,1);
    const restricted=await read(id,true,false);
    assert(restricted.waited && !restricted.preview && restricted.bytes.equals(source));
    assert.equal(downloads-count,2);
    row.removedAt=1;
    await assert.rejects(read(id,true),{status:404});
    setRow(cover);
  }
  source=Buffer.from(cover);
  source.fill(0,Math.floor(source.length/2));
  await assert.rejects(read('invalid',true),{status:422});
  // Truncate inside the frame while preserving the RIFF sizes and metadata.
  source=cover.subarray(0,160000);
  source=Buffer.from(source);
  assert.equal(source.toString('ascii',12,16),'VP8 ');
  source.writeUInt32LE(source.length-8,4);
  source.writeUInt32LE(source.length-20,16);
  assert.equal((await sharp(source).metadata()).width,1350);
  setRow(source);
  await assert.rejects(read('invalid',true),{status:422});
  source=cover;
  setRow(source);
  assert((await read('invalid',true)).preview);
}
console.log('PASS mixed readers, restricted reads, removal, digest mismatch, incomplete frame, recovery');

// If the cover triggers a compact request first, measure what a simultaneous
// full-size reader pays for sharing the same validated bytes.
source=cover;
const identity={postId:'post',bytes:cover.length,sha256:createHash('sha256').update(cover).digest('hex')};
const store={doc:()=>({get:async()=>({data:()=>identity})})};
const joined=[[],[]];
for(let n=0;n<14;n++){
  for(const index of n%2?[1,0]:[0,1]){
    const count=downloads;
    const start=performance.now();
    const read=compact=>versions[index].readAttachedMedia(store,'join-'+n,'post',undefined,true,compact);
    const thumb=read(true);
    const full=await read(false);
    if(n>=2)joined[index].push(performance.now()-start);
    assert(!full.preview && full.bytes.equals(cover));
    assert((await thumb).preview);
    assert.equal(downloads-count,1);
  }
}
console.log('concurrent original p50/p90/max',joined.map(quantiles));

// Exercise a portrait and an alpha channel without importing user files.
const alpha=await sharp(cover).resize(1050,1550).ensureAlpha(0.6).webp({quality:90}).toBuffer();
for(source of [alpha,await sharp(cover).resize(900,1500).webp({quality:89}).toBuffer()]){
  const image={postId:'post',bytes:source.length,sha256:createHash('sha256').update(source).digest('hex')};
  const files={doc:()=>({get:async()=>({data:()=>image})})};
  let previous;
  for(const api of versions){
    const {preview}=await api.readAttachedMedia(files,'portrait','post',undefined,true,true);
    assert(preview);
    const info=await sharp(preview).metadata();
    if(previous) {
      assert.equal(info.hasAlpha,previous.hasAlpha);
      assert(Math.abs(info.width/info.height-previous.width/previous.height)<.002);
      assert(info.height<=1200&&info.width<=840);
    }
    previous=info;
  }
}
console.log('PASS portrait proportions and transparency');
