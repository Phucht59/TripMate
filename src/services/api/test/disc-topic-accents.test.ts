import {expect,it} from 'vitest';
import {analyse,language,themes} from '../src/disc/evidence.ts';
import {communityTopics} from '../src/recommendation/interests.ts';

it.each([
  ['Chưa tới nơi, đang đợi bạn.',[]],
  ['Đi dạo ở Hồ Gươm',['Đi bộ']],
  ['ĐI DẠO PHỐ CỔ',['Văn hóa','Đi bộ']],
  ['Đi đảo Lý Sơn',['Biển đảo']],
  ['Đi dạo trên đảo, ghé chùa rồi ra vịnh.',['Văn hóa','Đi bộ','Biển đảo']],
  ['Chưa ghé chùa, đang ngắm hoa đào.',['Văn hóa']],
  ['Đổi chuyến ở ga Vinh, đi Điện Biên.',[]],
  ['Đi Vinh bằng tàu. Từ Vinh, Nghệ An về Trà Vinh.',[]],
  ['Chuyến từ TP. Vinh ra vịnh Lan Hạ',['Biển đảo']],
  ['Leo đồi ngắm vịnh',['Thiên nhiên','Biển đảo']],
  ['ghe chua roi ra dao, ngam vinh ha long',['Văn hóa','Biển đảo']],
  ['di bo tren doi',['Thiên nhiên','Đi bộ']],
] as const)('shares accent-aware travel topics across Community and Explore for %s',(body,expected)=>{
  expect(themes(body)).toEqual(expected);
  expect(communityTopics(body.normalize('NFD'),[])).toEqual(expected);
  expect(language(body).topics).toEqual(expected);
});

it('retains independent place evidence after removing a misleading syllable',()=>{
  const body='Chưa đi dạo ở đây lần nào.';
  expect(communityTopics(body,[])).toEqual(['Đi bộ']);
  const expected=['Văn hóa','Đi bộ'];
  expect(communityTopics(body,['hoi-an'])).toEqual(expected);
  expect(analyse({kind:'post',body,places:['hoi-an'],photos:[]}).topics).toEqual(expected);
});
