import {it,expect,describe} from 'vitest';
import {catalog} from '../src/catalog.ts';
import {searchCities,cityPlace} from '../src/world-cities.ts';
import {featurePlace} from '../src/world-search.ts';
import {guideZone} from '../src/guide-timezone.ts';
import {prepareRouteExit,reorderDay} from '../src/trips.ts';
import type {Firestore} from 'firebase-admin/firestore';

describe('Indexed world directory',()=>{
  it.each([['Singapore','SG'],['singapo','SG'],['Xi ngap po','SG'],['新加坡','SG'],['SG','SG'],
    ['Paris Pháp','FR'],['Tokyo Japan','JP'],['Nhật Bản','JP'],['東京','JP'],['한국','KR'],['Seoul','KR'],
    ['Hàn Quốc','KR'],['USA','US'],['Mỹ','US'],['MY','MY'],['UAE','AE'],['São Paulo','BR'],
    ['Sydney','AU'],['Berlin','DE'],['Cairo','EG'],['Hà Nội','VN'],['Bangkok','TH'],['London','GB'],
  ])('resolves %s to %s',(query,iso)=>{
    const [city]=searchCities(query);
    expect(city?.countryCode).toBe(iso);
    expect(catalog.get(city.id)).toEqual(city);
    expect(city.coordinates).toHaveLength(2);
    expect(()=>new Intl.DateTimeFormat('en',{timeZone:city.timezone})).not.toThrow();
  });
  it('retains canonical ids without expanding the domestic itinerary catalog',()=>{
    const before=catalog.size;
    expect(searchCities('  Singapore  ')[0]).toMatchObject({id:'world-g1880252',name:'Singapore',timezone:'Asia/Singapore'});
    expect(cityPlace('world-g01880252')).toBeUndefined();
    expect(cityPlace('world-g1234567899')).toBeUndefined();
    expect(searchCities('++++')).toEqual([]);
    expect(catalog.size).toBe(before);
    expect([...catalog.keys()].some(key=>key.startsWith('world-'))).toBe(false);
  });
  it('rejects a provider row without a stable id or valid coordinates',()=>{
    const properties={osm_type:'W',osm_id:123,name:'Example'};
    const feature={properties,geometry:{type:'Point',coordinates:[139.69,35.68]}};
    expect(featurePlace(feature)).toMatchObject({id:'world-w123',coordinates:[35.68,139.69]});
    expect(featurePlace({...feature,properties:{...properties,osm_id:-1}})).toBeUndefined();
    expect(featurePlace({...feature,geometry:{...feature.geometry,coordinates:[-200,20]}})).toBeUndefined();
  });
  it('uses the timezone of the published stop, never a distant namesake',()=>{
    expect(guideZone(cityPlace('world-g1880252'))).toBe('Asia/Singapore');
    expect(guideZone(catalog.get('hoi-an'))).toBe('Asia/Ho_Chi_Minh');
    const place={destination:'Singapore',region:'Quốc tế' as const,countryCode:'SG',coordinates:[1.28,103.86] as [number,number]};
    expect(guideZone(place)).toBe('Asia/Singapore');
    expect(guideZone({...place,countryCode:'US'})).toBeUndefined();
    expect(guideZone({...place,coordinates:[3,101]})).toBeUndefined();
  });
  it('hydrates only the onward OSM stop before checking travel time on a cold worker',async()=>{
    const onward=featurePlace({geometry:{type:'Point',coordinates:[103.8607,1.2836]},
      properties:{osm_type:'N',osm_id:9302905987,name:'Marina Bay Sands',countrycode:'SG',city:'Singapore'}})!;
    const reads:string[]=[];
    const store={doc:(path:string)=>path,getAll:async(...paths:string[])=>{
      reads.push(...paths);return [{id:onward.id,data:()=>onward}];
    }} as unknown as Firestore;
    const times=['08:00','10:00','12:00','14:00'];
    const visits=times.map((time,i)=>({id:'stop'+i,title:'Stop',time,dayIndex:1,date:null,placeId:'world-g1880252'}));
    visits.push({...visits[0],id:'next',dayIndex:2,placeId:onward.id},{...visits[0],id:'later',dayIndex:3,placeId:'world-n9999999'});
    const order=['stop0','stop2','stop1','stop3'];
    const sort=()=>reorderDay(visits,order,2,'OWNER',times,false,[10,10,10,10],'Asia/Singapore');
    expect(sort).toThrow();
    await prepareRouteExit(store,visits,order[0]);
    expect(sort().stops.map(stop=>stop.id)).toEqual([...order,'next','later']);
    await prepareRouteExit(store,visits,order[0]);
    expect(reads).toEqual(['beta2WorldPlaces/'+onward.id]);
  });
});
