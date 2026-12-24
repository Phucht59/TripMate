import {expect,it} from 'vitest';
import {matchesTopic} from './PlaceTopics';

it('keeps Vietnamese tones when a single word changes meaning',()=>{
  for(const text of ['Buổi sáng quán đỡ đông.','Nên về lúc nào?','Rẽ qua hẻm bên trái.']){
    expect(matchesTopic(text,'Chi phí')).toBe(false);
  }
  for(const text of ['vé','20.000 đồng','Rẻ.','Miễn phí!'.normalize('NFD'),'gia ca hop ly']){
    expect(matchesTopic(text,'Chi phí')).toBe(true);
  }
});
it('matches whole phrases across punctuation and never drops the default list',()=>{
  expect(matchesTopic('Quán cà-phê','Ăn uống')).toBe(true);
  expect(matchesTopic('Có chỗ gửi xe?','Đi lại')).toBe(true);
  expect(matchesTopic('','')).toBe(true);
});
