import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {storyPortraitRepresentation as portrait} from '@tripmate/api-contract/connection';

export async function checkStoryPortrait({db,writer,reader,api}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const source=await sharp('apps/web/public/assets/catalog/hoi-an.webp')
    .resize(900,1600).webp({quality:88}).toBuffer();
  const info=bytes=>({bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  const story=db.doc('beta2Stories/portrait');
  const media=db.doc('beta2Media/portrait-file');
  const block=db.doc('beta2Accounts/'+writer.uid+'/blocks/'+reader.uid);
  const expiresAt=Date.now()+600000;
  await story.create({uid:writer.uid,photoId:media.id,caption:'Hội An',expiresAt});
  await media.create({uid:writer.uid,storyId:story.id,...info(source)});
  const path='/v1/stories/portrait/photo';
  const get=(accept=portrait)=>api.request(path,{headers:{authorization:'Bearer '+reader.token,accept}});
  const original=globalThis.fetch;
  const env={...process.env};
  delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
  process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.example.test';
  process.env.TRIPMATE_MEDIA_SUPABASE_KEY='sb_secret_fixture';
  let downloads=0,during,storage=source;
  globalThis.fetch=async(input,options)=>{
    if(new URL(String(input)).hostname!=='storage.example.test')return original(input,options);
    downloads++;
    await during?.();
    return new Response(storage,{headers:{'content-type':'image/webp'}});
  };
  try{
    assert.equal((await api.request(path,{headers:{accept:portrait}})).status,401);
    assert.equal(downloads,0);
    const response=await get();
    assert.equal(response.status,200);
    assert.equal(response.headers.get('content-type'),portrait);
    assert.match(response.headers.get('cache-control'),/no-store/);
    assert.match(response.headers.get('vary'),/accept/i);
    const small=Buffer.from(await response.arrayBuffer());
    const meta=await sharp(small).metadata();
    assert.equal(meta.width,240);
    assert.equal(meta.height,240);
    assert(!meta.exif&&!meta.xmp&&!meta.icc);
    assert(small.length<=source.length*.75);
    const originalFile=await get('*/*');
    assert.equal(originalFile.headers.get('content-type'),'image/webp');
    assert.deepEqual(Buffer.from(await originalFile.arrayBuffer()),source);
    assert.equal(downloads,2);
    const dir='.local/launch/portrait-transfer';
    await mkdir(dir,{recursive:true});
    await writeFile(dir+'/source.webp',source);
    await writeFile(dir+'/portrait.webp',small);
    const burst=await Promise.all(Array.from({length:4},()=>get()));
    const lengths=await Promise.all(burst.map(async file=>{
      assert.equal(file.status,200);
      const bytes=Buffer.from(await file.arrayBuffer());
      assert.deepEqual(bytes,file.headers.get('content-type')===portrait?small:source);
      return bytes.length;
    }));
    console.log('PORTRAIT bytes',source.length,small.length,'concurrent',lengths);
    assert.deepEqual(lengths,Array(4).fill(small.length));
    for(const [change,reset] of [
      [()=>block.set({blocked:true}),()=>block.delete()],
      [()=>story.update({withdrawn:true}),()=>story.update({withdrawn:false})],
      [()=>story.update({expiresAt:Date.now()-1}),()=>story.update({expiresAt})],
      [()=>media.update({retiring:true}),()=>media.update({retiring:false})],
    ]){
      const prior=downloads;
      during=change;
      try{
        assert.equal((await get()).status,404);
        during=undefined;
        assert.equal((await get()).status,404);
        assert.equal(downloads,prior+1);
      }finally{during=undefined;await reset()}
    }
    storage=small;
    await media.update(info(storage));
    const fallback=await get();
    assert.equal(fallback.headers.get('content-type'),'image/webp');
    assert.deepEqual(Buffer.from(await fallback.arrayBuffer()),storage);
    console.log('PORTRAIT verified expiry, block, withdrawal, retired slot, small file and fresh full view');
  }finally{
    globalThis.fetch=original;
    for(const key of ['TRIPMATE_MEDIA_SIGNING_KEY','TRIPMATE_MEDIA_SUPABASE_URL','TRIPMATE_MEDIA_SUPABASE_KEY']){
      if(env[key]===undefined)delete process.env[key];else process.env[key]=env[key];
    }
    await Promise.all([story.delete(),media.delete()]);
  }
}
