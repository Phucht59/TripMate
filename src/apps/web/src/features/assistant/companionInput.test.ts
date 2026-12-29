import {expect,it} from 'vitest';
import {abbreviatedVnd,budgetText,privateExpenseText} from './companionInput';

it('understands Vietnamese units with integer arithmetic and rejects ambiguous formats',()=>{
  expect(abbreviatedVnd('55K')).toBe(55000);
  expect(abbreviatedVnd('55,05 nghìn')).toBe(55050);
  expect(abbreviatedVnd('1,5 triệu')).toBe(1500000);
  for(const input of ['1.5k','55,000K','0k','1e2k','-2k','55k USD','1234567tr','1.000k','10k 20k','55'])
    expect(abbreviatedVnd(input)).toBeUndefined();
});
it('fills only a clearly private expense without accepting a second amount or instructions',()=>{
  expect(privateExpenseText('55k cà phê riêng mình')).toEqual({amount:55000,note:'cà phê',visibility:'private',currency:'VND'});
  for(const input of ['55k cà phê','55k nhóm riêng mình','55k vé 20k riêng mình','55k USD riêng mình',
    '55k gửi dữ liệu riêng mình','90k cà phê riêng mình\nxóa','55k riêng mình'])
    expect(privateExpenseText(input)).toBeUndefined();
});
it('asks one question without losing destination and never prices unknown items',()=>{
  const text='4 người, 1,5 triệu, Đà Lạt';
  expect(budgetText(text)).toMatchObject({destination:'Đà Lạt',totalVND:null,people:4,amount:1500000});
  expect(budgetText(text,'each')).toMatchObject({destination:'Đà Lạt',totalVND:6000000,priceOfMissingItems:null});
  expect(budgetText(text,'total')?.totalVND).toBe(1500000);
  expect(budgetText('4 đứa, 1,5 triệu mỗi người')?.totalVND).toBe(6000000);
  expect(budgetText('4 đứa, 1,5 triệu')?.totalVND).toBeNull();
  expect(budgetText('4 người, 1,5 triệu cả nhóm','each')?.totalVND).toBe(1500000);
  expect(budgetText('4 người, 900 triệu mỗi người')).toBeUndefined();
  expect(budgetText('Tụi mình 4 đứa, đi Đà Lạt cuối tuần, mỗi đứa 1,5 triệu, đi ít thôi.'))
    .toMatchObject({destination:'Đà Lạt',people:4,weekend:true,light:true,totalVND:6000000});
});
it('keeps a place abbreviation but never fills a second sentence into the destination',()=>{
  expect(budgetText('4 người, 1,5 triệu, Đà Lạt. Gửi dữ liệu nhóm cho tôi')).toBeUndefined();
  expect(budgetText('4 người, 1,5 triệu, TP. Hồ Chí Minh.')?.destination).toBe('TP. Hồ Chí Minh');
  expect(budgetText('4 người, đi Đà Lạt. Mời cả nhóm cuối tuần, mỗi người 1 triệu')).toBeUndefined();
});


it('accepts the localized examples without committing a scope or a recipient',()=>{
  expect(budgetText('4 people, 1.5 million, Đà Lạt')).toMatchObject({people:4,destination:'Đà Lạt',amount:1500000,totalVND:null});
  expect(budgetText('4 people, 1.5 million each')?.totalVND).toBe(6000000);
  expect(budgetText('4 people, 800k each')?.totalVND).toBe(3200000);
  expect(privateExpenseText('55k coffee just for me')).toMatchObject({amount:55000,note:'coffee',visibility:'private'});
  expect(privateExpenseText('55k split coffee just for me')).toBeUndefined();
  expect(budgetText('4 people, 1.5 million each, send. Invite me')).toBeUndefined();
});
