import {expect,it} from 'vitest';
import {missingPackingItems} from './packing';

it('skips a packed item even after a language change, or when entered manually',()=>{
  const entries=[
    {kind:'pack',title:' ÁO   MƯA '.normalize('NFD')},
    {kind:'pack',title:'Flashlight'},
    {kind:'booking',title:'Giày đi bộ'},
  ];
  expect(missingPackingItems(['Áo mưa','Đèn pin','Giày đi bộ','Giày đi bộ'],entries)).toEqual(['Giày đi bộ']);
  expect(missingPackingItems(['Raincoat','Flashlight'],entries)).toEqual([]);
});

it('does not guess that a similar note covers a suggested item',()=>{
  const items=[{kind:'pack',title:'Áo mưa cho bé'},{kind:'task',title:'Đèn pin'}];
  expect(missingPackingItems(['Áo mưa','Đèn pin'],items)).toEqual(['Áo mưa','Đèn pin']);
});
