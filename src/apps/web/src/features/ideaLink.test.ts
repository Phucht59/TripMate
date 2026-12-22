import {it,expect} from 'vitest';
import {parseIdeaLink,mapPin} from './ideaLink';

const origin='https://127.0.0.1:4173';
it('turns a TripMate post or place URL into only a source type and a validated id',()=>{
  expect(parseIdeaLink(' heytripmate.me/places/da-lat/?ref=abc#map ',origin)).toEqual({kind:'place',id:'da-lat'});
  expect(parseIdeaLink(origin+'/posts/abc_1?tracking=hidden',origin)).toEqual({kind:'post',id:'abc_1'});
});

it('ignores other hosts, user information, noncanonical IDs and unrelated TripMate pages',()=>{
  for(const url of ['https://heytripmate.me.invalid/posts/post','https://name@heytripmate.me/places/id',
    'https://heytripmate.me@invalid.example/places/id','http://heytripmate.me/places/id',
    origin+'/posts/a%2Fb',origin+'/trips/id',origin+'/places/x/more',origin+'/posts/','javascript:void(0)']){
      expect(parseIdeaLink(url,origin)).toBeNull();
  }
});
it('reads explicit map markers or a place name locally and discards extra URL data',()=>{
  const coordinates:[number,number]=[11.9418694,108.4466611];
  expect(mapPin('https://www.google.com/maps/search/?api=1&query=11.9418694%2C108.4466611&token=secret#foo'))
    .toEqual({source:'Google Maps',coordinates,name:''});
  expect(mapPin('https://www.openstreetmap.org/?mlat=11.9418694&mlon=108.4466611#map=5/40/35'))
    .toEqual({source:'OpenStreetMap',coordinates,name:''});
  expect(mapPin('https://maps.google.com/?q=Hồ+Xuân+Hương,+Đà+Lạt')).toEqual({source:'Google Maps',name:'Hồ Xuân Hương, Đà Lạt'});
});
it('never follows links or treats a viewport, hidden query, invalid pair or ambiguous destination as a pin',()=>{
  for(const url of ['https://maps.app.goo.gl/path','http://www.google.com/maps?q=Lake',
    'https://www.google.com/maps/@10,50,8z','https://www.google.com.example.org/maps?q=Lake',
    'https://example.org@www.google.com/maps?q=Lake','https://www.google.com:8888/maps?q=Lake',
    'https://www.openstreetmap.org/#map=15/21/108','https://www.openstreetmap.org/?mlon=100',
    ...['q=99,50','q=0,200','q=-1,-200','q=1,2,3','q=Lake&q=Hill','q=Lake&query=Lake','q=0,0&destination=Hanoi','q=Lake%0AToken','q=//evil.example','q=a%3Ftoken%3Dabc','q='+'X'.repeat(2049)]
      .map(query=>'https://www.google.com/maps?'+query)])expect(mapPin(url)).toBeNull();
});
