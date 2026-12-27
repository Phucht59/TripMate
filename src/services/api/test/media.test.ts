import { afterEach, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Firestore } from 'firebase-admin/firestore';
import sharp from 'sharp';
import { cleanWebp, forgetPublicAlbum, readAttachedMedia, readStoryImage } from '../src/media.ts';

afterEach(()=>{
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function mediaFixture() {
  const bytes = await readFile(new URL('../../../apps/web/public/assets/catalog/ha-long.webp',import.meta.url));
  const digest = {bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  const row = {postId:'post',...digest,removedAt:0};
  const db = {doc:()=>({get:async()=>({data:()=>row})})} as unknown as Firestore;
  vi.stubEnv('VERCEL',undefined);
  vi.stubEnv('TRIPMATE_MEDIA_SIGNING_KEY',undefined);
  vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_URL','https://storage.example.test');
  vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_KEY','fixture');
  const download = vi.fn(async()=>new Response(bytes,{headers:{'content-type':'image/webp'}}));
  vi.stubGlobal('fetch',download);
  return {bytes,digest,row,db,download};
}

it.each([true,false])('shares only concurrent story transfers, first portrait %s',async small=>{
  const {bytes,digest,db,download} = await mediaFixture();
  const read = (portrait:boolean)=>readStoryImage(db,'id',digest,portrait);
  const pair = await Promise.all([read(small),read(!small)]);
  const [icon,full]=small?pair:pair.reverse();
  expect(download).toHaveBeenCalledTimes(1);
  expect(full.bytes.equals(bytes)).toBe(true);
  expect(full.portrait).toBeUndefined();
  expect(await sharp(icon.portrait).metadata()).toMatchObject({width:240,height:240});
  await read(false);
  expect(download).toHaveBeenCalledTimes(2);
  await expect(readStoryImage(db,'id',{...digest,sha256:'invalid'},true)).rejects.toMatchObject({status:422});
  await expect(read(false)).resolves.toMatchObject({portrait:undefined});
  expect(download).toHaveBeenCalledTimes(4);
});

it('fits a scrolling page in the public cache, validates slots, evicts edited and expired covers', async()=>{
  const {bytes,row,db,download}=await mediaFixture();
  const get=(id:string,shared=true)=>readAttachedMedia(db,id,'post',undefined,shared,true);
  const first=await get('lead');
  expect(first.preview!.length).toBeLessThan(bytes.length*.75);
  expect(await sharp(first.preview).metadata()).toMatchObject({width:840,height:560});
  for(let i=1;i<20;i++)await get('image'+i);
  expect((await get('lead')).waited).toBe(false);
  expect(download).toHaveBeenCalledTimes(20);
  row.removedAt=Date.now();
  await expect(get('lead')).rejects.toMatchObject({status:404});
  row.removedAt=0;
  expect((await get('lead',false)).preview).toBeUndefined();
  forgetPublicAlbum(db,'post');
  expect((await get('lead')).waited).toBe(true);
  const now=Date.now();
  vi.spyOn(Date,'now').mockReturnValue(now+6*60_000+1);
  expect((await get('lead')).waited).toBe(true);
  expect(download).toHaveBeenCalledTimes(23);
});

it('decodes only bounded, single-frame WebP images without metadata', async () => {
  const sample = (width: number) => sharp({ create: { width, height: 32, channels: 4, background: '#11223366' } });
  const image = await sample(64).webp().toBuffer();
  expect(await cleanWebp(image)).toBe(true);
  expect(await cleanWebp(await sample(64).webp({ lossless: true }).toBuffer())).toBe(true);
  expect(await cleanWebp(await sample(1601).webp().toBuffer())).toBe(false);
  expect(await cleanWebp(await sample(64).withExif({ IFD0: { Artist: 'Test' } }).webp().toBuffer())).toBe(false);
  expect(await cleanWebp(await sample(64).png().toBuffer())).toBe(false);
  expect(await cleanWebp(image.subarray(0, 24))).toBe(false);
  const invalid = Buffer.from('RIFF\x0c\0\0\0WEBPVP8 \0\0\0\0','binary');
  expect(await cleanWebp(invalid)).toBe(false);
});

it('prepares a full grid of public tiles under a burst and rechecks each attachment', async()=>{
  const {bytes,row,db,download}=await mediaFixture();
  vi.stubEnv('TRIPMATE_DISC_RERANK','on');
  const get=(i:number,shared=true)=>readAttachedMedia(db,'tile'+i,'post',undefined,shared,'tile');
  const grid=await Promise.all(Array.from({length:9},(_,i)=>get(i)));
  expect(download).toHaveBeenCalledTimes(9);
  for(const file of grid) {
    expect(file.waited).toBe(true);
    expect(file.preview!.length).toBeLessThan(bytes.length*.75);
    expect(await sharp(file.preview).metadata()).toMatchObject({width:360,height:240});
  }
  const full=await readAttachedMedia(db,'tile4','post',undefined,true,true);
  expect(await sharp(full.preview).metadata()).toMatchObject({width:840,height:560});
  expect((await get(4)).waited).toBe(false);
  expect(download).toHaveBeenCalledTimes(9);
  expect((await get(4,false)).preview).toBeUndefined();
  expect(download).toHaveBeenCalledTimes(10);
  row.removedAt=Date.now();
  await expect(get(4)).rejects.toMatchObject({status:404});
});
