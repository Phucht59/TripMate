import {it,expect} from 'vitest';
import {reportStatus} from '../src/disc/reports.ts';

const now=2000000;
const row=(uid:string,createdAt=now)=>({type:'post',status:'requested',uid,createdAt});
const check=(rows:Parameters<typeof reportStatus>[0])=>reportStatus(rows,'post','owner',100,now);

it('K10 groups distinct pending reports without accepting duplicate voices or unrelated records',()=>{
  expect(check([])).toBe('none');
  expect(check([row('owner'),row('x',99),row('y',now+1),{...row('z'),type:'guide'},
    {...row('other'),status:'resolved'},row('a',NaN),{}])).toBe('none');
  const repeated=Array.from({length:40},()=>row('one'));
  expect(check(repeated)).toBe('pending');
  expect(check([...repeated,row('b')])).toBe('partial');
  const group=['a','b','c'].map(id=>row(id));
  expect(check([...group,row('a'),row('owner')])).toBe('pending');
  expect(check([...group,row('d',now-600001)])).toBe('pending');
  expect(check([...group,row('d',now-600000)])).toBe('clustered');
  expect(check([row('d'),...group,row('d',now-600001)])).toBe('pending');
});
