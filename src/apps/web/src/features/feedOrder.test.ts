import {expect,it} from 'vitest';
import {authorSamples,orderForYou} from './feedOrder';
const now=Date.UTC(2026,11,27),ctx={now,city:'Đà Lạt',places:['lake'],seen:[]};
const row=(id:string,handle=id)=>({id,author:{handle,displayName:handle},createdAt:now,canDelete:handle==='me',
  placeIds:[] as string[],visibility:'public' as const,trip:null});
it('prefers recent, relevant questions over repeated self posts without dropping posts',()=>{
  const input=[row('one','me'),row('two','me'),row('three','me'),row('four'),{...row('five'),purpose:'question' as const,location:'da lat'}];
  const result=orderForYou(input,ctx);
  expect(result[0].id).toBe('five');
  expect(result.slice(0,3).filter(p=>p.canDelete)).toHaveLength(1);
  expect(input[0].id).toBe('one');
  expect(new Set(result)).toEqual(new Set(input));
});
it('never resurrects a revoked ID, deduplicates and retains ordering on pagination',()=>{
  const rows=[row('3'),row('2'),row('1'),row('3')];
  expect(orderForYou(rows,ctx,['4','2','1','2']).map(r=>r.id)).toEqual(['2','1','3']);
  expect(orderForYou([] ,ctx,['old'])).toEqual([]);
});
it('keeps a single author readable and unread preferences local to the supplied context',()=>{
  const rows=[row('one','me'),row('two','me')];
  expect(orderForYou(rows,ctx)).toEqual(rows);
  expect(orderForYou(rows,{...ctx,seen:['one']})[0].id).toBe('two');
  expect(orderForYou(rows,ctx)).toEqual(rows);
});
it('limits public suggestions to distinct eligible authors',()=>{
  const rows=[row('mine','me'),{...row('group'),groupId:'g'},row('withdrawn'),{...row('optout'),distribute:false},
    {...row('private'),visibility:'followers' as const},row('a'),row('a2','a'),row('b'),row('c'),row('d')];
  expect(authorSamples(rows,ctx,new Set(['withdrawn'])).map(x=>x.author.handle)).toEqual(['a','b','c']);
});
it('avoids starving an old author across bounded windows',()=>{
  const items=Array.from({length:140},(_,i)=>row(String(i),i<24?'me':String(i)));
  const ordered=orderForYou(items,ctx);
  expect(ordered[23].id).toBe('23');
  expect(ordered.length).toBe(140);
});
