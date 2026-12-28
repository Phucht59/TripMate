import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import type {Firestore} from 'firebase-admin/firestore';
import sharp from 'sharp';
import {afterEach,expect,it,vi} from 'vitest';
import * as regional from '../src/regional-preview.ts';
import {rememberPublishedAlbum} from '../src/media.ts';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs()});

it('encodes only the published public cover, within the existing budget and at full feed quality',async()=>{
  const file=await readFile(new URL('../../../apps/web/public/assets/catalog/ha-long.webp',import.meta.url));
  const identity={bytes:file.length,sha256:createHash('sha256').update(file).digest('hex')};
  const {width,height}=await sharp(file).metadata();
  const assets=['a','b'].map(id=>({ref:{id},identity,file,size:{width,height}})) as Parameters<typeof rememberPublishedAlbum>[2];
  const prepare=vi.fn<(file:Promise<Buffer|undefined>)=>void>();
  const cache=vi.spyOn(regional,'regionalPreview').mockReturnValue({read:vi.fn(),save:vi.fn(),prepare});
  const store={} as Firestore;
  rememberPublishedAlbum(store,'album',assets);
  rememberPublishedAlbum(store,'private',assets.map(a=>({...a,file:undefined})),true);
  vi.stubEnv('TRIPMATE_LEAD_PHOTO','off');
  rememberPublishedAlbum(store,'disabled',assets,true);
  expect(cache).not.toHaveBeenCalled();
  vi.stubEnv('TRIPMATE_LEAD_PHOTO','on');
  rememberPublishedAlbum(store,'published',assets,true);
  expect(cache).toHaveBeenCalledTimes(1);
  expect(cache).toHaveBeenCalledWith('published','a',identity);
  const image=await prepare.mock.calls[0][0];
  const original=await sharp(file).resize({width:840,height:1200,fit:'inside',withoutEnlargement:true})
    .webp({quality:77,effort:1}).toBuffer();
  expect(image?.equals(original)).toBe(true);
  expect(prepare).toHaveBeenCalledTimes(1);
});
