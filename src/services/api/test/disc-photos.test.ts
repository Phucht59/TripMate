import {analyse,reliableScene} from '../src/disc/evidence.ts';
import {expect,it} from 'vitest';
import {attachedPhoto,currentPhotos,attachmentIds,permitted} from '../src/disc/outbox.ts';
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

it('K12 requires an exclusive live post attachment and its current owner',()=>{
  const asset={scope:'post',uid:'author',postId:'post1',sha256:'abc'};
  expect(attachedPhoto(asset,'post1','author')).toBe(true);
  expect(attachedPhoto(undefined,'post1','author')).toBe(false);
  for(const patch of [{scope:'memory'},{uid:'other'},{postId:'post2'},{sha256:''},{retiring:true},
    {removedAt:1},{storyId:'story'},{bookingId:'booking'},{memoryId:'memory'}]){
    expect(attachedPhoto({...asset,...patch},'post1','author')).toBe(false);
  }
});
it('K12 checks every sampled photo, including missing frames and a changed cover',()=>{
  const info={photos:[{id:'a',checksum:'foo'},{id:'b',checksum:'bar'}],summary:{cover:'a'},image:'foo'};
  const media=new Map([['a',{sha256:'foo'}],['b',{sha256:'bar'}]]);
  expect(currentPhotos(info,media)).toBe(true);
  expect(currentPhotos({...info,image:'bar'},media)).toBe(false);
  media.set('b',{sha256:'foo'});
  expect(currentPhotos(info,media)).toBe(false);
  media.delete('b');
  expect(currentPhotos(info,media)).toBe(false);
  expect(currentPhotos({photos:[]},new Map())).toBe(true);
});
it('K22 limits attachment lookups to post files before constructing references',()=>{
  const ids=['a','b','c','d','e'];
  expect(attachmentIds('post',{mediaIds:ids})).toEqual(ids);
  expect(attachmentIds('guide',{mediaIds:ids})).toEqual([]);
  for(const mediaIds of [[...ids,'f'],['a/b'],[null],'a']){
    expect(attachmentIds('post',{mediaIds})).toBeUndefined();
  }
});

it('K18 rejects malformed public sources before worker and reader attachment lookups',()=>{
  const post={uid:'author',visibility:'public'};
  const ids=Array.from({length:105},(_,i)=>'asset-'+i);
  expect(permitted('post',{...post,mediaIds:ids.slice(0,5)})).toBe(true);
  expect(permitted('post',{...post,mediaIds:ids})).toBe(false);
  expect(permitted('post',{...post,mediaIds:['bad/path']})).toBe(false);
  expect(permitted('post',{...post,mediaIds:['a','a']})).toBe(false);
  expect(permitted('post',{...post,mediaIds:['a'],albumKey:'trip'})).toBe(false);
  expect(permitted('post',{...post,visibility:'private'})).toBe(false);
});

it('abstains on uncertain scenes without suppressing commercial review',()=>{
  const photo={id:'image',hash:'1',clarity:1,shape:1,light:1,
    semantic:{scene:'sea',confidence:.18,travel:.91,commercial:.75,personal:.1,model:'cpu'}};
  expect(reliableScene(photo)).toBeUndefined();
  const result=analyse({body:'Đà Lạt',kind:'post',places:['da-lat'],photos:[photo]});
  expect(result.reasons).toContain('uncertain-scene');
  expect(result.reasons).toContain('commercial-review');
  expect(result.reasons).not.toContain('place-conflict');
  expect(result.state).toBe('limited');
  expect(reliableScene({...photo,semantic:{...photo.semantic,confidence:.9}})?.scene).toBe('sea');
  expect(reliableScene({...photo,semantic:{...photo.semantic,scene:'other',confidence:.9}})).toBeUndefined();
});

it('flags a likely poster behind a travel cover without restricting the album or guessing its location',()=>{
  const cover={id:'front',hash:'0000000000000000',clarity:1,shape:1,light:1,
    semantic:{scene:'sea',confidence:.8,travel:.95,commercial:.1,personal:.1,model:'cpu'}};
  const poster={...cover,id:'second',hash:'ffffffffffffffff',
    semantic:{...cover.semantic,scene:'poster',travel:.1,commercial:.93}};
  const check=(second:typeof poster)=>analyse({body:'Một ngày bên biển',kind:'post',places:[],photos:[cover,second]});
  const result=check(poster);
  expect(result.cover).toBe('front');
  expect(result.areas).toEqual([]);
  expect(result.reasons).toContain('poster-in-album');
  expect(result.state).not.toBe('limited');
  expect(result.featured).toBe(false);
  expect(check({...poster,semantic:{...poster.semantic,confidence:.15}}).reasons).not.toContain('poster-in-album');
});
