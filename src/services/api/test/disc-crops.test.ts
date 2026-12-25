import {readFile} from 'node:fs/promises';
import {expect,it,vi,afterEach} from 'vitest';
import sharp from 'sharp';
import {analysePhotos} from '../src/disc/photos.ts';
import {diversify,type Candidate,type Profile} from '../src/disc/rank.ts';
import {fromRow} from '../src/disc/feed.ts';
import {readSketch,similarCover,visualKey,cachedFrames,storeFrames,cropSketch} from '../src/disc/crops.ts';
import {distance} from '../src/disc/evidence.ts';

afterEach(()=>{vi.unstubAllEnvs()});
const load=(name:string)=>readFile(new URL('../../../scripts/disc/fixtures/'+name+'.webp',import.meta.url));
const viewer:Profile={version:0,personalized:false,prefer:[],less:[],hidden:[],authors:[]};

it('K13 separates a cropped reupload from the original across authors while retaining both cards',async()=>{
  vi.stubEnv('TRIPMATE_DISC_CROPS','on');
  const raw=await load('ta-xua');
  const {width,height}=await sharp(raw).metadata();
  const dx=Math.round(width*.10),dy=Math.round(height*.10);
  const crop=await sharp(raw).extract({left:dx,top:dy,width:width-2*dx,height:height-2*dy}).resize(480).jpeg().toBuffer();
  const sources=[raw,crop,await load('hue')];
  const entries=sources.map((buf,i)=>({id:'p'+i,checksum:'image'+i,load:async()=>buf}));
  const first=await analysePhotos(entries,[]);
  const again=await analysePhotos(entries,first.results);
  expect(again.bytes).toBe(0);
  expect(again.results).toEqual(first.results);
  const items=again.results.map((p,i)=>fromRow({
    kind:'post',id:p.id,rank:[96,94,80][i],createdAt:1000,owner:'author'+i,image:p.checksum,
    summary:{hash:p.hash,state:'eligible',areas:[],topics:[],type:'story'},cropKey:p.cropKey
  },1000));
  expect(distance(items[0].hash!,items[1].hash!)).toBeGreaterThanOrEqual(9);
  const order=(cards:Candidate[])=>diversify(cards,viewer,'demo',1000).map(row=>row.item.id);
  expect(order(items)).toEqual(['p0','p2','p1']);
  const [a,b,c]=items.map(x=>visualKey(x.hash,x.cropKey)!);
  expect(similarCover(a,b)).toBe(true);
  expect(similarCover(b,a)).toBe(true);
  expect(similarCover(a,c)).toBe(false);
  expect(order(items.map(p=>({...p,cropKey:undefined})))).toEqual(['p0','p1','p2']);
  expect(order(items.slice(0,2))).toEqual(['p0','p1']);
  expect(order([items[0],{...items[1],image:items[0].image}])).toEqual(['p0']);
  vi.stubEnv('TRIPMATE_DISC_CROPS','off');
  expect(order(items)).toEqual(['p0','p1','p2']);
  expect(order([{...items[0],hash:items[1].hash},items[1],items[2]])).toEqual(['p0','p2','p1']);
});

it('K18 stores only one cover signature and never reattaches it to a changed photo',()=>{
  const photos=[{id:'a',checksum:'1',cropKey:'first'},{id:'b',checksum:'2',cropKey:'second'}];
  const saved=storeFrames(photos,photos[1]);
  expect(saved.cropKey).toBe('second');
  expect(saved.photos[1].cropKey).toBeUndefined();
  const reused=cachedFrames(saved.photos,'b','2',saved.cropKey);
  expect(reused).toEqual(photos);
  expect(cachedFrames(saved.photos,'b','changed',saved.cropKey)).toEqual(saved.photos);
  expect(cachedFrames(saved.photos,'another','2',saved.cropKey)).toEqual(saved.photos);
  expect(storeFrames(reused,reused[0]).photos[1].cropKey).toBe('second');
  expect(storeFrames([])).toEqual({photos:[]});
});

it('K13 ignores weak frames and unsupported formats, preserving all legacy 64-bit distances',()=>{
  expect(cropSketch(new Uint8Array(224**2).fill(100),[100,100,100])).toBeUndefined();
  expect(readSketch('2'+'a'.repeat(63))).toBeUndefined();
  expect(readSketch('1'+'A'.repeat(63))).toBeUndefined();
  expect(visualKey('bad')).toBeUndefined();
  const base='0'.repeat(16);
  for(let n=0;n<=64;n++){
    const other=((1n<<BigInt(n))-1n).toString(16).padStart(16,'0');
    expect(similarCover(visualKey(base)!,visualKey(other)!)).toBe(distance(base,other)<9);
  }
});
