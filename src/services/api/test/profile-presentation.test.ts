import {describe,expect,it} from 'vitest';
import {profileDisplay,profileDisplayWrite} from '@tripmate/api-contract/social';
import {highlightSet,profileMoment} from '@tripmate/api-contract/connection';

describe('profile presentation compatibility and boundaries',()=>{
  it('reads existing layouts and accepts changes to a single preference',()=>{
    expect(profileDisplay.parse({version:1,avatar:null,grid:[]})).toEqual({version:1,avatar:null,grid:[]});
    expect(profileDisplayWrite.safeParse({version:1,avatar:null}).success).toBe(true);
    expect(profileDisplayWrite.safeParse({version:1,defaultView:'photos'}).success).toBe(true);
    expect(profileDisplayWrite.safeParse({version:1,defaultView:'private'}).success).toBe(false);
    expect(profileDisplayWrite.safeParse({version:1}).success).toBe(false);
  });
  it('requires a unique grid and one in-grid index for each chosen cover',()=>{
    const cover={postId:'trip-photo',index:1};
    const layout={version:1,grid:['trip-photo'],covers:[cover]};
    expect(profileDisplayWrite.safeParse(layout).success).toBe(true);
    for(const change of [{grid:[]},{grid:['trip-photo','trip-photo']},{covers:[cover,cover]},
      {covers:[{...cover,index:-1}]},{covers:[{...cover,index:0.5}]},{grid:['/private']}])
      expect(profileDisplayWrite.safeParse({...layout,...change}).success).toBe(false);
  });
  it('keeps old highlights readable without exposing owner or object paths',()=>{
    const item=profileMoment.parse({id:'moment',author:{handle:'alice',displayName:'Alice'},caption:'',
      createdAt:1,expiresAt:86400001,highlight:'Hồ',uid:'private-id',photoId:'secret'});
    expect(item.highlightOrder).toBeUndefined();
    expect(item).not.toHaveProperty('photoId');
    expect(item).not.toHaveProperty('uid');
  });
  it('requires a unique selection, a visible cover and explicit previous titles',()=>{
    const first={id:'lake',previous:null},last={id:'hill',previous:'Alps',remove:true};
    const update={items:[first,last],title:'Ngày mới',cover:'lake'};
    expect(highlightSet.safeParse(update).success).toBe(true);
    for(const change of [{cover:'hill'},{cover:'not-my-story'},{items:[first,first]},
      {items:[{id:'lake'}]},{items:[]},{title:' '},{uid:'other'},{items:[{...first,uid:'other'}]}])
      expect(highlightSet.safeParse({...update,...change}).success).toBe(false);
  });
});
