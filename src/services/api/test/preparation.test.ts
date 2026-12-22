import {it,expect} from 'vitest';
import {prepDate,prepPreview,prepInput,type PrepBook} from '@tripmate/api-contract/journey';
import {changePreparation} from '../src/preparation.ts';

const empty:PrepBook={version:'initial',items:[]};
const keys={version:'initial',baseRevision:1,operationId:'preparationtest01'};
const booking={kind:'booking' as const,title:'Vé xe',daysBefore:1,cancellation:'2026-12-24',
  zone:'Asia/Ho_Chi_Minh',note:'private',contact:'contact',code:'ticket'};

it('keeps cancellation dates fixed, handles leap days and does not emit booking secrets in previews',()=>{
  expect(prepDate('2028-03-01',1)).toBe('2028-02-29');
  expect(prepDate(null,1)).toBeNull();
  const book=changePreparation(empty,{...keys,action:'save',value:booking},'v1');
  const row=prepPreview.parse(book).items[0];
  expect(row).toEqual({id:'v1',done:false,daysBefore:1,kind:'booking',title:'Vé xe',cancellation:'2026-12-24',zone:'Asia/Ho_Chi_Minh'});
  expect(prepInput.safeParse({...keys,action:'save',value:booking,uid:'other'}).success).toBe(false);
});

it('rejects stale checklists and skips duplicate packing entries without changing checked items',()=>{
  const pack={...keys,action:'pack' as const,titles:['Áo mưa','áo   mưa','Áo mưa'.normalize('NFD')]};
  const first=changePreparation(empty,pack,'first');
  expect(first.items).toHaveLength(1);
  expect(()=>changePreparation(first,pack,'second')).toThrow();
  const done=changePreparation(first,{...keys,action:'check',id:first.items[0].id,done:true,version:'first'},'second');
  expect(changePreparation(done,{...pack,version:'second'},'third').items).toEqual(done.items);
  expect(done.items[0].done).toBe(true);
  expect(first.items[0].done).toBe(false);
});
