import {expect,it} from 'vitest';
import {authorSamples,guestOrder,orderForYou} from './feedOrder';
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
it('uses an explicit follow and a previously liked place without letting a single destination flood the opening',()=>{
  const posts=[...Array.from({length:6},(_,i)=>({...row('a'+i),placeIds:['same']})),
    {...row('seoul'),placeIds:['kr'],feedHint:'following' as const},
    {...row('tokyo'),placeIds:['jp']},{...row('tokyo2'),placeIds:['jp'],hearted:true},
    {...row('paris'),placeIds:['fr']}];
  const result=orderForYou(posts,ctx);
  expect(result[0].id).toBe('seoul');
  expect(result.slice(0,4).some(p=>p.id==='tokyo')).toBe(true);
  expect(new Set(result.slice(0,5).flatMap(p=>p.placeIds)).size).toBe(4);
  expect(result).toHaveLength(posts.length);
});
it('leaves a read item in place while paging, then gives a fresh author the next opening',()=>{
  const inputs=[row('1'),row('2'),row('3')];
  const context={...ctx,unread:false,seen:['1','2']};
  expect(orderForYou(inputs,context,['1','2']).map(p=>p.id)).toEqual(['1','2','3']);
  expect(orderForYou(inputs,context)[0].id).toBe('3');
});

it('rotates an unchanged guest opening only on request, then rejoins allowed IDs on Back',()=>{
  const rows=[row('one'),row('two'),row('three'),{...row('four'),placeIds:['lake']}];
  expect(guestOrder(rows,[])).toEqual(rows);
  const ids=guestOrder(rows,[],true).map(p=>p.id);
  expect(ids).toEqual(['four','three','one','two']);
  const next=guestOrder([...rows.slice(0,3),row('five'),rows[1]],ids);
  expect(next.map(p=>p.id)).toEqual(['three','one','two','five']);
});
