import {it,expect} from 'vitest';
import {parseIdeaLink} from './ideaLink';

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
