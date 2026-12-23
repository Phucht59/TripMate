import {postBody} from '@tripmate/api-contract/social';
import {expect,it} from 'vitest';
import {discoverPosts} from '../src/discovery.ts';
import type {FeedPost} from '../src/feed-ranking.ts';
function entry(id:string,handle:string,body:string,place?:string):FeedPost{
  return {id,author:{handle,displayName:handle},createdAt:60,body,mediaIds:['photo-'+id],
    visibility:'public',kind:'photo',canDelete:false,placeIds:place?[place]:[],trip:null,heartCount:0,hearted:false,
    placeHints:place?[{id:place,name:place,destination:place,region:'Miền Bắc'}]:[]};
}

it('limits discovery to relevant, authorized sources, including unpinned travel writing',()=>{
  const watch=entry('watch','one','Dây đồng hồ');
  const travel=entry('ferry','two','Kinh nghiệm đi phà trước bình minh');
  const trip=entry('sea','one','Từ boong tàu','Hạ Long');
  const items=discoverPosts([watch,travel,trip,{...trip,id:'personal',visibility:'private'},{...trip,id:'board',groupId:'local'}],{});
  expect(items.map(item=>item.id).sort()).toEqual(['ferry','sea']);
  expect(discoverPosts([watch,travel,trip],{destination:'Hạ Long',query:'ha long'})).toEqual([trip]);
  expect(discoverPosts([travel],{query:'kinh nghiem'})).toEqual([travel]);
});

it('varies the first sources without dropping a second account or rewriting input',()=>{
  const a=entry('a','one','Chèo kayak','Hạ Long');
  const b=entry('b','one','Chèo kayak','Hạ Long');
  const c=entry('c','two','Chèo kayak','Hội An');
  const list=[a,b,c];
  expect(discoverPosts(list,{})).toEqual([a,c,b]);
  expect(list.map(item=>item.id)).toEqual(['a','b','c']);
  const picture={...a,photoDescriptions:['Bãi cát nhìn từ xa']};
  expect(discoverPosts([picture],{query:'bai cat'})).toEqual([picture]);
});

it('accepts a declaration only on a post that unambiguously names the same place',()=>{
  const item={operationId:'VisitPolicyM6Test001',kind:'status',visibility:'private',mediaIds:[],guideId:null,
    body:'Một sáng trên vịnh',placeIds:['ha-long'],sharedVisit:'ha-long'};
  expect(postBody.safeParse(item).success).toBe(true);
  for(const patch of [{placeIds:[]},{placeIds:['ha-long','hoi-an']},{sharedVisit:'hoi-an'},
    {groupId:'friends'},{purpose:'question'},{kind:'trip',guideId:'guide'},
    {checkInId:'private-id'},{visitedAt:10},{latitude:1}]){
    expect(postBody.safeParse({...item,...patch}).success).toBe(false);
  }
});
