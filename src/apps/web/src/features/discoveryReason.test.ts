import {expect,it} from 'vitest';
import {english} from '@/lib/english';
import {discoveryReason} from './discoveryReason';

it('translates the reason while retaining place names, scales and distance uncertainty',()=>{
  const en=(text:string)=>english[text]??text;
  const cases=[
    ['Ảnh tương tự · cảnh biển ở Đà Nẵng','Similar photos · seaside views in Đà Nẵng'],
    ['Cùng chủ đề · Thiên nhiên','Shared topic · Nature'],
    ['Cùng điểm đến · Đà Lạt','In the same destination · Đà Lạt'],
    ['Khoảng 200 m giữa hai ghim · Hội An','About 200 m between pins · Hội An'],
    ['Khoảng 1,2 km giữa hai ghim · Huế','About 1.2 km between pins · Huế'],
    ['Dưới 100 m giữa hai ghim · Huế','Under 100 m between pins · Huế'],
    ['Cùng địa điểm','Same place'],
  ];
  for(const [label,translation] of cases){
    expect(discoveryReason(label,en)).toBe(translation);
    expect(discoveryReason(label,text=>text)).toBe(label);
  }
});

it('provides English labels for the related place controls and accessible save actions',()=>{
  for(const label of ['Lưu','Gợi ý theo dữ liệu','Bỏ lưu địa điểm','Ẩn địa điểm này','Ẩn cẩm nang này',
    'Ẩn bài viết','Ít nội dung tương tự','Ẩn tác giả khỏi Khám phá','Đăng nhập để tùy chỉnh']){
    expect(english[label],label).toBeTruthy();
  }
});
