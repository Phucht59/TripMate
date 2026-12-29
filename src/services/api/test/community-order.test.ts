import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {afterEach,it,expect,vi} from 'vitest';
import * as engine from '../src/recommendation/community-order.ts';
import {binary,sourceHash} from '../src/recommendation/order.generated.ts';
import {mixWindow,type Prepared} from '../src/recommendation/community-window.ts';
import type {FeedPost} from '../src/feed-ranking.ts';
import {catalog} from '../src/catalog.ts';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs()});

it('ships the checked source and a bounded module without any host imports',async()=>{
  const source=await readFile(new URL('../rust/community_order.rs',import.meta.url),'utf8');
  expect(createHash('sha256').update(source.replaceAll('\r\n','\n')).digest('hex')).toBe(sourceHash);
  const wasm=new WebAssembly.Module(Buffer.from(binary,'base64'));
  expect(WebAssembly.Module.imports(wasm)).toEqual([]);
  const {order,memory}=new WebAssembly.Instance(wasm).exports;
  expect(memory).toBeInstanceOf(WebAssembly.Memory);
  if(typeof order!=='function')throw Error('Missing order function');
  expect(order(0)).toBe(0);
  expect(order(25)).toBe(0);
});

const now=Date.UTC(2026,11,29);
const places=[...catalog.keys()].slice(0,10);
const options={saved:new Set([places[1]]),following:new Set(['author3']),now,interests:{'Đi bộ':0.48,'Nhiếp ảnh':-0.4}};
const bodies=['','Đi bộ đi bộ','Liên hệ ngay','Chụp ảnh Hạ Long giờ nào?',
  'Đi bộ chụp ảnh ở Đà Lạt lúc sáng sớm, đi quanh hồ thật đẹp.','Đừng liên hệ ngay.'];
function sample(seed:number,n:number){
  function draw(bound:number){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed/2**32*bound);
  }
  const count=draw(8)+1;
  return Array.from({length:n},(_,i):FeedPost=>{
    const handle='author'+draw(count);
    return {id:String(i),author:{handle,displayName:handle},createdAt:now-draw(4)*3600000,
      body:bodies[draw(bodies.length)],visibility:'public',kind:'photo',mediaIds:['image'+i],
      placeIds:Array.from({length:draw(4)},()=>places[draw(places.length)]),
      ...(draw(3)===0?{editorial:true}:{}),canDelete:!draw(8),trip:null,hearted:false,heartCount:0};
  });
}
it('orders actual member windows exactly like the fallback, including hints and the opening photo',()=>{
  const call=vi.spyOn(engine,'numericOrder');
  const rows=Array.from({length:260},(_,seed)=>sample(seed,12+seed%13));
  vi.stubEnv('TRIPMATE_RUST_COMMUNITY','off');
  const expected=rows.map(input=>mixWindow(input,options));
  expect(call).not.toHaveBeenCalled();
  vi.stubEnv('TRIPMATE_RUST_COMMUNITY','on');
  for(const [i,input] of rows.entries()){
    const result=mixWindow(input,options);
    expect(result).toEqual(expected[i]);
    expect(call.mock.results.at(-1)?.value).toHaveLength(input.length);
  }
  expect(call).toHaveBeenCalledTimes(rows.length);
  mixWindow(sample(2,8),options);
  expect(call).toHaveBeenCalledTimes(rows.length);
});

it('declines unrepresentable label sets and keeps subsequent windows independent',()=>{
  const call=vi.spyOn(engine,'numericOrder');
  vi.stubEnv('TRIPMATE_RUST_COMMUNITY','on');
  const input=sample(71,24);
  mixWindow(input,options);
  const prepared=call.mock.calls[0][0] as Prepared[];
  const wide=prepared.map((item,i)=>({...item,places:[String(i),String(i+24)]}));
  expect(engine.numericOrder(wide)).toBeUndefined();
  expect(engine.numericOrder([...prepared,prepared[0]])).toBeUndefined();
  expect(engine.numericOrder(prepared)).toEqual(call.mock.results[0].value);
});

it('preserves source ties, delayed place bonuses and author priority after sorting by score',()=>{
  const {input,order,memory}=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(binary,'base64'))).exports;
  if(!(memory instanceof WebAssembly.Memory) || typeof input!=='function' || typeof order!=='function')
    throw Error('Unexpected ranking ABI');
  const start=input();
  const scores=new Float64Array(memory.buffer,start,24*6);
  const fields=new Uint32Array(memory.buffer,start,24*12);
  type Item={base:number;author?:number;caption?:number;pin?:number;promo?:boolean};
  const rank=(rows:Item[])=>{
    fields.fill(0);
    rows.forEach(({base,author,caption=0,pin=0,promo=false},i)=>{
      scores[i*6]=base;
      fields[i*12+2]=author??i;
      fields[i*12+4]=caption;
      fields[i*12+6]=i; // distinct formats keep these cases independent
      fields[i*12+7]=Number(promo);
      fields[i*12+8]=fields[i*12+9]=pin;
    });
    const ptr=order(rows.length);
    return ptr?Array.from(new Uint8Array(memory.buffer,ptr,rows.length)):undefined;
  };
  // The higher base is penalized for repeating a caption. The earlier
  // source row must win the resulting exact tie even if it was scored later.
  expect(rank([{base:4},{base:10,caption:1},{base:20,caption:1}])).toEqual([2,0,1]);
  // A lower base after an already losing candidate can still gain +3.
  const pin=1<<31;
  expect(rank([{base:10},{base:9},{base:8,pin},{base:7,pin},{base:6,pin}])?.[0]).toBe(2);
  expect(rank([{base:10},{base:9},{base:0,author:2},{base:0,author:2},{base:0,author:2},
    {base:800,author:2,promo:true},{base:700,promo:true}])).toEqual([2,0,3,1,4,6,5]);
  expect(rank([{base:NaN}])).toBeUndefined();
  expect(rank([{base:0,author:24}])).toBeUndefined();
  expect(rank([{base:0},{base:0}])).toEqual([0,1]);
});
