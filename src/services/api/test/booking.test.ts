import {it,expect} from 'vitest';
import {reservation,prepPreview} from '@tripmate/api-contract/journey';
import {changePreparation} from '../src/preparation.ts';

const booking={kind:'hotel' as const,manager:'Riêng',state:'confirmed' as const,zone:'Asia/Ho_Chi_Minh',
  start:'2026-12-26T13:00',end:'2026-12-27T10:00',stopIds:['stop1','stop2']};
const amounts={currency:'KWD',deposit:0.1,total:0.3,refunded:0,installments:[{amount:0.2,due:'2026-12-24'}]};
it('compares deposits and installments in exact minor units',()=>{
  const valid=(fields:object)=>reservation.safeParse({...booking,amounts,...fields}).success;
  expect(valid({})).toBe(true);
  expect(valid({amounts:{...amounts,total:0.299}})).toBe(false);
  expect(valid({amounts:{...amounts,currency:'VND'}})).toBe(false);
  expect(valid({amounts:{...amounts,refunded:0.099},state:'partialRefund'})).toBe(true);
  expect(valid({amounts:{...amounts,refunded:0.1},state:'partialRefund'})).toBe(false);
  expect(valid({amounts:{...amounts,refunded:0.1},state:'refunded'})).toBe(true);
  expect(valid({amounts:{...amounts,refunded:0.101},state:'refunded'})).toBe(false);
  expect(valid({amounts:{...amounts,installments:[{amount:0.1,due:'2026-12-25'},{amount:0.1,due:'2026-12-24'}]}})).toBe(false);
});
it('rejects duplicate links, a missing check-in, clock gaps and folds',()=>{
  for(const fields of [{stopIds:['stop1','stop1']},{start:undefined},{end:booking.start},{zone:'badzone'},
    ...['2026-03-08T02:30','2026-11-01T01:30'].map(start=>({zone:'America/New_York',start}))]){
    expect(reservation.safeParse({...booking,...fields}).success).toBe(false);
  }
});
it('preserves details on legacy edits and strips attachments and amounts from previews',()=>{
  const fields={kind:'booking' as const,title:'Khách sạn',code:'private',contact:'private',note:'private',daysBefore:1,cancellation:null,zone:null};
  const keys={operationId:'bookingtest001',baseRevision:1,id:'id1',version:'v1'};
  const row={...fields,id:'id1',done:true,reservation:{...booking,amounts},confirmationId:'media'};
  const book={version:'v1',items:[row]};
  expect(()=>changePreparation(book,{...keys,action:'check',done:false},'v2')).toThrow();
  const next=changePreparation(book,{...keys,action:'save',value:{...fields,title:'Đã sửa'}},'v2');
  expect(next.items[0]).toEqual({...row,title:'Đã sửa'});
  expect(JSON.stringify(prepPreview.parse(next))).not.toMatch(/media|private|amounts|manager|stopIds/);
});
