import {it,expect,describe} from 'vitest';
import {catalog} from '../src/catalog.ts';
import {searchCities,cityPlace} from '../src/world-cities.ts';
import {featurePlace} from '../src/world-search.ts';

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
});
