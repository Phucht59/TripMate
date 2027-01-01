import {expect,it} from 'vitest';
import {abbreviatedVnd,budgetText,expensePreview,privateExpenseText,wholeVnd} from './companionInput';

it('keeps VND totals identical in manual and private sentence entry',()=>{
  for(const [input,amount] of [
    ['1tr2',1200000],['1.200.000đ',1200000],['1,200,000',1200000],['55 000',55000],
    ['80k',80000],['50,5k',50500],['1 000 000 000 ₫',1000000000],
  ] as const){
    expect(wholeVnd(input),input).toBe(amount);
    expect(expensePreview(input+' cà phê',true),input).toMatchObject({amount,note:'cà phê'});
  }
  for(const raw of ['1tr2k','2tr5 40k','2tr-1','1,200.000','1.200,000','1,200,02','1,2đ','1tr2000','1.00.000đ','1,000,000,001','2tr3 USD','50k 10k']){
    expect(wholeVnd(raw),raw).toBeUndefined();
    expect(expensePreview(raw+' cà phê',true),raw).toBeUndefined();
  }
});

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
it('never adds permission to an unscoped sentence or multiplies the quantity',()=>{
  expect(expensePreview('55k cà phê',false)).toBeUndefined()
  expect(expensePreview('55k cà phê',true)).toMatchObject({amount:55000,category:'Ăn uống'})
  expect(expensePreview('1,2 triệu khách sạn riêng mình',false)).toMatchObject({amount:1200000,category:'Lưu trú'})
  expect(expensePreview('50000 taxi',true)?.category).toBe('Di chuyển')
  expect(expensePreview('50.000 cà phê'.normalize('NFD'),true)?.category).toBe('Ăn uống')
  expect(expensePreview('55k taxi khách sạn',true)?.category).toBe('Khác')
  expect(expensePreview('2 ly cà phê 80k riêng mình',false)).toMatchObject({count:2,amount:80000,note:'2 ly cà phê'})
  expect(expensePreview('3 phần cơm 350 triệu',true)).toMatchObject({count:3,amount:350000000})
  expect(privateExpenseText('2 ly cà phê 80k riêng mình')).toBeUndefined()
  for(const raw of ['12,5','0','-50000','1e5','1 2','2.5','1.50.000','10k-20k','1000000001','2.000.000.000']){
    expect(wholeVnd(raw)).toBeUndefined()
    expect(expensePreview(raw+' ăn tối',true)).toBeUndefined()
  }
  for(const raw of ['10k nhóm, tôi trả','20k $20','15k hoặc 50k','55k riêng mình','1,2 triệu USD','20k chia đôi','50k-80k trà','20k cá nhân, mời bạn']){
    expect(expensePreview(raw,true)).toBeUndefined()
  }
  expect(wholeVnd('1.000.000.000')).toEqual(1000000000)
})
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
