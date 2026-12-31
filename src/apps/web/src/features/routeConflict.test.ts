import {expect,it} from 'vitest';
import {routeConflict} from './routeConflict';
import {budgetText} from './assistant/companionInput';
const trip={id:'ha',name:'Phố cổ',destination:'Hội An'};
const lake={id:'dl',name:'Hồ',destination:'Đà Lạt'};
const pool=[trip,lake];
const stops=[{day:1,place:lake}];
it('checks identity and active day, never the user title',()=>{
  const check=routeConflict('hoi an',1,stops,pool,'2027-01-02');
  expect(check).toMatchObject({city:'Hội An',suggestion:'Đà Lạt',stops:[lake]});
  expect(routeConflict('Hội An',1,stops,pool,'2027-01-03')?.key).not.toBe(check?.key);
  expect(routeConflict('Đà Lạt',1,stops,pool,'')).toBeUndefined();
  expect(routeConflict('Tự đặt',1,stops,pool,'')).toBeUndefined();
  expect(routeConflict('Hội An',1,[{day:0,place:lake}],pool,'')).toBeUndefined();
  expect(routeConflict('Hội An',1,[{day:1,place:{...lake,destination:'?'}}],pool,'')).toBeUndefined();
  expect(routeConflict('Hội An',2,[{day:1,place:trip},{day:2,place:lake}],pool,'')).toBeUndefined();
});
it.each([
  'Cuối tuần này 2 người đi Đà Lạt 2 ngày 1 đêm, 1,5 triệu mỗi người',
  '1,5 triệu mỗi người, 2 người đi Đà Lạt 2 ngày cuối tuần này',
  'Đi Đà Lạt, 2 người, 1,5 triệu mỗi người, cuối tuần này',
])('separates explicit weekend and price in %s',raw=>{
  expect(budgetText(raw)).toMatchObject({people:2,mode:'each',totalVND:3000000,weekend:true,destination:'Đà Lạt'});
});
it('does not make up a calendar, price scope or duration',()=>{
  expect(budgetText('2 người đi Đà Lạt 2 ngày 1 đêm, 1,5 triệu')).toMatchObject({totalVND:null,weekend:false});
  for(const phrase of ['2 người đi Đà Lạt 2 ngày 3 đêm, 1,5 triệu',
    '2 người đi Hội An 3 ngày cuối tuần này, 2 triệu','2 người đi Đà Lạt, 2 triệu USD','2 người đi Hội An, -2 triệu'])expect(budgetText(phrase)).toBeUndefined();
});
