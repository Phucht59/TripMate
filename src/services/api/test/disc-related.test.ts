import {afterEach,expect,it,vi} from 'vitest';
import {catalog} from '../src/catalog.ts';
import {pinMeters} from '../src/place-detail.ts';
import {relation,visibleAnchor} from '../src/disc/related.ts';
import {catalogLinks} from '../src/disc/catalog-links.ts';
import type {Candidate} from '../src/disc/rank.ts';

const origin=catalog.get('dai-noi')!;
const place=(id:string,area:string,topics=['Văn hóa']):Candidate=>
  ({kind:'place',id,type:'place',area,place:id,topics,quality:80,createdAt:0});
afterEach(()=>vi.unstubAllEnvs());

it('DISC-04 uses only sourced coordinates for pin distance and does not infer a position for a post',()=>{
  const temple=catalog.get('thien-mu')!;
  const inHue=place(temple.id,temple.destination);
  expect(pinMeters(origin,temple)).toBeGreaterThan(3000);
  expect(relation(origin,inHue)?.reason).toBe('Cùng điểm đến · Huế');
  const [lat,lon]=temple.coordinates!;
  const close={...origin,coordinates:[lat+.002,lon] as [number,number]};
  expect(pinMeters(close,temple)).toBeCloseTo(222.4,0);
  expect(relation(close,inHue)?.reason).toBe('Khoảng 200 m giữa hai ghim · Huế');
  const near=(step:number)=>({...close,coordinates:[lat+step,lon] as [number,number]});
  expect(relation(near(.0005),inHue)?.reason).toBe('Dưới 100 m giữa hai ghim · Huế');
  expect(relation(near(.011),inHue)?.reason).toBe('Khoảng 1,2 km giữa hai ghim · Huế');
  expect(relation(near(.027),inHue)?.reason).toBe('Cùng điểm đến · Huế');
  expect(relation(close,inHue)!.context).toBeGreaterThan(relation(near(.011),inHue)!.context);
  expect(relation(close,{...inHue,kind:'post'})?.reason).toBe('Cùng điểm đến · Huế');
  expect(relation(close,{...inHue,kind:'guide',place:close.id})?.reason).toBe('Cùng địa điểm');
  for(const coordinates of [null,[NaN,lon],[91,lon],[lat,181]] as ([number,number]|null)[]){
    expect(pinMeters({...close,coordinates},temple)).toBeUndefined();
    expect(relation({...close,coordinates},inHue)?.reason).toBe('Cùng điểm đến · Huế');
  }
  expect(relation({...close,coordinatesSource:undefined},inHue)?.reason).toBe('Cùng điểm đến · Huế');
});

it('DISC-04 visual pairs are mutual, bounded, tied to the current photo and never a claim of proximity',()=>{
  vi.stubEnv('TRIPMATE_DISC_VISION','on');
  vi.stubEnv('TRIPMATE_DISC_CATALOG_VISUALS','on');
  const beach=catalog.get('bai-sao')!,coast=place('son-tra','Đà Nẵng',['Thiên nhiên']);
  expect(relation(beach,coast)?.reason).toBe('Ảnh tương tự · cảnh biển ở Đà Nẵng');
  expect(relation({...beach,photo:'/assets/catalog/hoi-an.webp'},coast)?.reason).toBe('Cùng chủ đề · Thiên nhiên');
  expect(relation({...beach,category:'Ăn sáng'},coast)).toBeUndefined();
  expect(relation(beach,{...coast,kind:'post'})?.reason).toBe('Cùng chủ đề · Thiên nhiên');
  expect(relation(beach,place(beach.id,beach.destination))).toBeUndefined();
  expect(relation(beach,{...coast,type:'notice'})).toBeUndefined();
  expect(visibleAnchor('unknown')).toBeUndefined();
  const count=new Map<string,number>();
  for(const {left,right} of catalogLinks.edges){
    for(const [a,b] of [[left,right],[right,left]]){
      count.set(a,(count.get(a)??0)+1);
      const from=catalog.get(a),to=catalog.get(b);
      if(from&&to)expect(relation(from,place(b,to.destination))?.reason).toMatch(/^Ảnh tương tự/);
    }
  }
  expect(Math.max(...count.values())).toBeLessThanOrEqual(2);
  vi.stubEnv('TRIPMATE_DISC_VISION','off');
  expect(relation(beach,coast)?.reason).toBe('Cùng chủ đề · Thiên nhiên');
  vi.stubEnv('TRIPMATE_DISC_VISION','on');
  vi.stubEnv('TRIPMATE_DISC_CATALOG_VISUALS','off');
  expect(relation(beach,coast)?.reason).toBe('Cùng chủ đề · Thiên nhiên');
});
