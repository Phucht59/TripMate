import {describe,expect,it} from 'vitest';
import {passportMap,passportSummary,type Memory} from './passport';

const memory=(id:string,destination:string,day:string,countryCode?:string,coordinates?:[number,number]):Memory=>
  ({day,place:{id,name:id,destination,region:countryCode?'Quốc tế':'Miền Trung',countryCode,coordinates,photo:'',category:'Thiên nhiên'}});

describe('Travel passport',()=>{
  const rows=[
    memory('river','Huế','2024-05-02',undefined,[16.45,107.61]),
    memory('river','Huế','2026-05-02',undefined,[16.45,107.61]),
    memory('palace','Huế','2026-05-04','VN',[16.46,107.62]),
    memory('desert','Huế','2026-05-03','US',[35,-111]),
    memory('garden','Orchard','2025-01-03','SG',[0,0]),
  ];
  it('distinguishes countries, deduplicates places and retains each individual memory',()=>{
    const all=passportSummary(rows,{},false);
    expect(all.years).toEqual(['2026','2025','2024']);
    expect(all.stats).toEqual({countries:3,destinations:3,places:4,cards:5});
    expect(all.pins).toHaveLength(3);
    expect(all.missing).toBe(1);
    expect(all.displayed[0].place.id).toBe('palace');
    expect(rows[0].day).toBe('2024-05-02');
  });
  it('keeps annual totals independent of destination filters and excludes revoked records',()=>{
    const annual=passportSummary(rows,{year:'2026',country:'VN'},true);
    expect(annual.stats).toEqual({countries:2,destinations:2,places:3,cards:3});
    expect(annual.albums).toHaveLength(1);
    expect(annual.displayed.map(row=>row.place.id)).toEqual(['palace','river']);
    const filters={year:'2026',album:annual.albums[0].key,country:'VN'};
    const shared=passportSummary([rows[3]],filters,true);
    expect(shared.displayed).toEqual([rows[3]]);
    expect(shared.region).toBe('');
    expect(shared.album).toBe('');
    expect(JSON.stringify(shared)).not.toMatch(/palace|river/);
    expect(passportSummary([],filters,true).pins).toEqual([]);
  });
  it('keeps placeless coordinates off the atlas without inferring a foreign country',()=>{
    const entry=memory('unknown','City','2026-02-12',undefined,[23,0]);
    entry.place.region='Quốc tế';
    const stats=passportSummary([entry,rows[4]],{},true);
    expect(stats.pins.map(p=>p.id)).toEqual(['unknown']);
    expect(stats.stats.countries).toBe(1);
  });
  it('fits points across the date line, keeps clustered stamps selectable and edges tappable',()=>{
    const {pins}=passportSummary([
      memory('east','A','2026-05-05','FJ',[0,179]),
      memory('west','B','2026-05-04','WS',[0,-179]),
      memory('far','B','2026-05-03','WS',[0,-165]),
    ],{},true);
    const close=passportMap(pins,320,154,false);
    expect(close.clusters).toHaveLength(2);
    expect(close.clusters[0].members.map(p=>p.id)).toEqual(['east','west']);
    for(const mode of [false,true]){
      const {clusters}=passportMap(pins,320,154,mode);
      for(const pin of clusters){
        expect(pin.x).toBeGreaterThanOrEqual(23);
        expect(pin.x).toBeLessThanOrEqual(297);
        expect(pin.y).toBeGreaterThanOrEqual(23);
        expect(pin.y).toBeLessThanOrEqual(131);
      }
    }
  });
});
