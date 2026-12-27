import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {catalog} from '../src/catalog.ts';
import {localPlaces} from '../src/landmarks.ts';
import {discoverPlaces,discoverySchema} from '../src/place-detail.ts';
import {circuits} from '../../../apps/web/src/features/cityPlans.ts';

it('keeps all curated stops resolvable, in their city and in time order',()=>{
  const keys=new Set<string>();
  for(const c of circuits){
    expect(keys.has(c.key)).toBe(false);
    keys.add(c.key);
    for(const [i,day] of c.days.entries()){
      let end=-1;
      for(const [n,clock,minutes,name,id] of day){
        expect(n).toBe(i+1);
        expect(catalog.get(id!)?.destination,id).toBe(c.city);
        expect(catalog.get(id!)?.name,id).toBe(name);
        const [h,m]=clock.split(':').map(Number);
        expect(h*60+m,id).toBeGreaterThanOrEqual(end);
        end=h*60+m+minutes;
        expect(end).toBeLessThan(1440);
      }
    }
  }
});

it('never substitutes illustrations for editorial photography or unverified prices',()=>{
  expect(new Set(localPlaces.map(p=>p.destination)).size).toBeGreaterThanOrEqual(16);
  for(const p of localPlaces){
    expect(discoverySchema.safeParse(p).success,p.id).toBe(true);
    expect(p.coordinates?.[0]).toBeGreaterThan(8);
    expect(p.coordinates?.[1]).toBeGreaterThan(102);
    expect(readFileSync(new URL('../../../apps/web/public'+p.photo,import.meta.url),'utf8')).toContain('<svg');
    if(p.id==='vn-bao-tang-quang-ninh'){
      expect(p.checkedAt).toBe('2026-12-27');
      expect(p.visitorSource).toBe('https://travel.quangninh.gov.vn/article/bao-tang-quang-ninh-bieu-tuong-than-da-giua-long-ha-long-2d1');
      expect(p.admission).toContain('Người lớn 40.000 ₫');
      expect(p.admission).toContain('20.000 ₫');
      expect(p.admission).toContain('10.000 ₫');
      expect(p.aliases).not.toContain('miễn phí');
      expect(p.admissionRangeVnd).toBeUndefined();
    }else if(p.admission)expect(p.aliases).toContain('miễn phí');
  }
});

it.each([
  ['cà phê Đà Lạt có view hồ','vn-thuy-ta'],['Bún bò Huế','vn-bun-bo-quan-cam'],
  ['mưa ở Đà Nẵng','vn-bao-tang-dieu-khac-cham'],['bánh mì phượng Hội An','vn-banh-mi-phuong'],
  ['Hà Nội ẩm thực','vn-banh-mi-dan-to'],['Đà Lạt đi cùng trẻ nhỏ','vn-quang-truong-lam-vien'],
])('finds a pin for %s without borrowing one from a note',(q,id)=>{
  expect(discoverPlaces(q,undefined,true).filter(row=>!row.match).map(row=>row.id)).toContain(id);
});
it('does not loosen constraints silently',()=>{
  for(const q of ['bún bò Đà Lạt Hội An','trời mưa ở Huế tắm biển','Hà Nội dưới 3 triệu','Huế 3 ngày','cafe gần Đà Lạt']){
    expect(discoverPlaces(q,undefined,true),q).toEqual([]);
  }
});

it('uses a unique public landmark for near searches and orders by distance',()=>{
  const cafes=discoverPlaces('cà phê gần hồ Xuân Hương',undefined,true);
  expect(cafes.length).toBeGreaterThanOrEqual(2);
  expect(cafes[0].id).toBe('vn-thuy-ta');
  const meters=cafes.map(cafe=>{
    expect(cafe.category).toBe('Cà phê');
    const match=cafe.lead?.match(/khoảng ([\d.]+) m theo đường thẳng/);
    expect(match).toBeTruthy();
    return Number(match![1].replaceAll('.',''));
  });
  expect(meters).toEqual([...meters].sort((a,b)=>a-b));
  expect(Math.max(...meters)).toBeLessThanOrEqual(2000);
  expect(discoverPlaces('cà phê gần hồ Xuân Hương','Huế',true)).toEqual([]);
  expect(discoverPlaces('cà phê gần tôi',undefined,true)).toEqual([]);
});

it('returns beach locations only and makes no claim about conditions',()=>{
  const list=discoverPlaces('đi tắm biển Đà Nẵng',undefined,true);
  expect(list.map(p=>p.id)).toEqual(['vn-bai-bien-my-khe']);
  expect(list[0].lead).toContain('chưa có thông tin');
  expect(discoverPlaces('tắm biển Đà Lạt',undefined,true)).toEqual([]);
});
