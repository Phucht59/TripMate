import {expect,it} from 'vitest';
import {textSketch,similarText} from '../src/disc/text.ts';
import {diversify,type Candidate,type Profile} from '../src/disc/rank.ts';
const text='Đi bộ dọc bờ hồ Xuân Hương từ lúc 6h sáng, vòng qua quảng trường rồi ghé ga Đà Lạt để xem giờ tàu. Nhớ hỏi nhân viên bán vé về giờ về từ Trại Mát. Đừng bước lên đường ray chụp ảnh. Ăn sáng gần cổng ga rồi bắt xe lên Cầu Đất. Mang áo mưa trong ba lô vì chiều trời hay thay đổi.';
const edited=text.replace('ba lô','túi xách');
const alternative='Đi bộ dọc bờ hồ Xuân Hương từ lúc 6h sáng, sau đó thuê xe máy lên đèo Tà Nung. Mình tránh đi khi sương mù dày và dừng ở nơi có thể đậu xe an toàn. Trên đường về ghé vườn hoa rồi ăn trưa với cả gia đình ở gần trung tâm.';
it('K04 detects small edits, ignores short comments, and distinguishes a common destination',()=>{
  const a=textSketch(text),b=textSketch(edited),c=textSketch(alternative);
  expect(a).toHaveLength(192);
  expect(textSketch('Đẹp quá')).toBeNull();
  expect(textSketch('Hồ Xuân Hương '.repeat(50))).toBeNull();
  expect(similarText(a,a)).toBe(true);
  expect(similarText(a,b)).toBe(true);
  expect(similarText(b,a)).toBe(true);
  expect(similarText(a,c)).toBe(false);
  expect(similarText(null,null)).toBe(false);
});
it('K13 spaces similar guides without denying different authors or changing eligibility',()=>{
  const viewer:Profile={version:0,personalized:false,prefer:[],less:[],hidden:[],authors:[]};
  const guide:Candidate={kind:'guide',id:'one',quality:96,createdAt:1000,topics:['Đi bộ'],type:'guide',area:'Đà Lạt',author:'a',textSketch:textSketch(text)};
  const near={...guide,id:'two',author:'b',quality:94,textSketch:textSketch(edited)};
  const different={...guide,id:'three',author:'c',quality:80,textSketch:textSketch(alternative)};
  const list=diversify([near,guide,different],viewer,'sample',1000);
  expect(list.map(x=>x.item.id)).toEqual(['one','three','two']);
  expect(diversify([near,guide],viewer,'sample',1000)).toHaveLength(2);
});
