import {expect,it} from 'vitest';
import {publicEvidence,statusOf,type Atlas} from '../src/admin/atlas.ts';
import {catalog} from '../src/catalog.ts';

const checkedAt='2026-12-24';
const now=Date.parse(checkedAt+'T00:00:00+07:00');
const source={reference:'QA-42',checkedAt};
const facts=(atlas:Atlas,id:string)=>Object.fromEntries(statusOf(atlas,id,now).facts.map(row=>[row.field,row]));

it('AD-04 keeps unknown dates separate from expired evidence and does not infer hours from a ticket price',()=>{
  const atlas:Atlas=new Map([['da-lat',{revision:0,needsCheck:true,facts:{}}]]);
  expect(statusOf(atlas,'da-lat',now).issues).toEqual(['incorrect']);
  expect(statusOf(atlas,'hoi-an',now).issues).not.toContain('outdated');
  expect(facts(atlas,'hoi-an').hours).toMatchObject({source:null,checkedAt:null});
  expect(facts(atlas,'hoi-an').admission).toMatchObject({checkedAt:'2026-12-22'});
  expect(facts(atlas,'thien-mu').admission).toMatchObject({source:'vinwonders.com',checkedAt:null});
});

it('AD-04 expires a dated field only after 180 days from midnight in Vietnam',()=>{
  const atlas:Atlas=new Map([['da-lat',{revision:1,hours:'09:00 – 17:00',facts:{hours:source}}]]);
  const expiry=now+180*86400000;
  expect(statusOf(atlas,'da-lat',expiry).issues).not.toContain('outdated');
  expect(statusOf(atlas,'da-lat',expiry+1).issues).toContain('outdated');
});

it.each(['hours','admission'] as const)('AD-04 revising %s preserves the other field and its expiry',field=>{
  const other=field==='hours'?'admission':'hours';
  // Hỏa Lò has both hours and admission backed by the same source.
  const atlas:Atlas=new Map([['hoa-lo',{revision:1,[field]:'Thử nghiệm',facts:{[field]:source}}]]);
  const place=catalog.get('hoa-lo')!;
  const rows=facts(atlas,'hoa-lo');
  expect(rows[field]).toMatchObject({source:source.reference,checkedAt});
  expect(rows[other]).toMatchObject({source:'hoalo.vn',checkedAt:place.checkedAt});
  expect(publicEvidence(atlas,'hoa-lo')[field]).toEqual({editorial:true,checkedAt});
  expect(publicEvidence(atlas,'hoa-lo')[other]).toEqual({link:place.visitorSource,checkedAt:place.checkedAt});
  expect(statusOf(atlas,'hoa-lo',now+179*86400000).issues).toContain('outdated');
});

it('AD-04 uses only the canonical place’s evidence when viewing an alias',()=>{
  const atlas:Atlas=new Map();
  atlas.set('thien-mu',{revision:1,canonical:'dai-noi',facts:{merge:source}});
  atlas.set('dai-noi',{revision:1,hours:'09:00 – 17:00',facts:{hours:source}});
  expect(facts(atlas,'thien-mu')).toEqual(facts(atlas,'dai-noi'));
  expect(publicEvidence(atlas,'thien-mu')).toEqual(publicEvidence(atlas,'dai-noi'));
});

it('AD-04 detects duplicates symmetrically after a rename and clears both when merged',()=>{
  const atlas:Atlas=new Map([['thien-mu',{revision:1,name:catalog.get('dai-noi')!.name,facts:{name:source}}]]);
  for(const id of ['thien-mu','dai-noi'])expect(statusOf(atlas,id,now).issues).toContain('duplicate');
  atlas.set('thien-mu',{revision:2,canonical:'dai-noi',facts:{merge:source}});
  for(const id of ['thien-mu','dai-noi'])expect(statusOf(atlas,id,now).issues).not.toContain('duplicate');
});
