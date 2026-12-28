import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import catalog from './catalog-images.json';
import {catalogPreview} from './catalogPreview';

const bytes=(path:string)=>readFileSync(new URL('../../public'+path,import.meta.url));
const root='/assets/catalog/';
it('uses a small local card on a normal rail, enough source pixels on dense screens and a wide cover on mobile',()=>{
  const beach=root+'bai-sao.webp';
  expect(catalogPreview(beach,'rail',2)).toBe(root+'cards/bai-sao.webp');
  expect(catalogPreview(beach,'rail',3)).toBe(root+'bai-sao-thumb.webp');
  expect(catalogPreview(beach,'rail',4)).toBe(beach);
  expect(catalogPreview(beach,'pocket',1)).toBe(root+'bai-sao-thumb.webp');
  expect(catalogPreview(beach,'pocket',2)).toBe(beach);
  expect(catalogPreview(root+'m6-cha-muc.webp','pocket',1)).toBe(root+'m6-cha-muc.webp');
});
it('never rewrites signed links, member uploads or unrecognised sources',()=>{
  for(const url of ['https://example.com/assets/catalog/bai-sao.webp','/v1/media/photo',
    root+'bai-sao.webp?token=value',root+'bai-sao-thumb.webp',root+'another.webp','toString']){
    expect(catalogPreview(url,'rail',1)).toBe(url);
  }
});
it('selects shipped WebP files without spending the large cover budget for rail tiles',()=>{
  for(const url of Object.keys(catalog)){
    for(const scale of [1,2,3,4])for(const usage of ['rail','pocket'] as const){
      const file=catalogPreview(url,usage,scale);
      expect(bytes(file).toString('ascii',8,12)).toBe('WEBP');
      if(usage==='pocket')expect(file).not.toContain('/cards/');
    }
  }
  const rail=['bai-sao','da-lat','dai-noi','dinh-doc-lap','ha-long'];
  const size=rail.reduce((n,key)=>n+bytes(catalogPreview(root+key+'.webp','rail',2)).byteLength,0);
  expect(size).toBeLessThan(48*1024);
});
