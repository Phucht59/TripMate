import {expect,it} from 'vitest';
import {containsLayer,initialCard,innerCard,layerSize} from './postcardScene';
import {strokeBox} from './postcardPress';
import type {CardLayer} from '@tripmate/api-contract/journey';

const place={placeId:'ha-long',destination:'Hạ Long',category:'Thiên nhiên',name:'Vịnh Hạ Long',day:'2026-12-28'};

it('names the region in the current language and keeps the exact stop on the cover',()=>{
  const vi=initialCard(place),en=initialCard(place,undefined,undefined,true);
  expect(vi.layers[0]).toMatchObject({text:'Một ngày ở Hạ Long'});
  expect(en.layers[0]).toMatchObject({text:'A day in Hạ Long'});
  expect(en.layers[1]).toMatchObject({text:expect.stringContaining('Vịnh Hạ Long')});
  expect(vi.layers[2]).toMatchObject({mark:'date'});
  expect(vi.tone).toEqual(en.tone);
  expect(initialCard(place,0,'Gió vẫn còn mặn').layers[1]).toMatchObject({text:'Gió vẫn còn mặn'});
  expect(initialCard({...place,day:undefined}).layers[2]).toMatchObject({mark:'post'});
});

it('starts a separate letter without copying the cover message',()=>{
  const art=initialCard(place,3,'Private cover title');
  const inside=innerCard(place,art.tone);
  expect(inside).toMatchObject({tone:3,layout:'letter'});
  expect(JSON.stringify(inside)).not.toContain('Private cover title');
  inside.layers.pop();
  expect(art.layers).toHaveLength(3);
});

it('keeps separated handwritten strokes selectable in a rotated, scaled layer',()=>{
  const lines=[[20,30,230,36],[410,39,470,50]];
  expect(strokeBox(lines)).toEqual({cx:245,cy:40,w:488,h:58});
  const ink:CardLayer={kind:'drawing',color:'#123456',lines,thickness:5,x:.5,y:.5,rotation:90,scale:.5};
  expect(containsLayer(ink,{x:750,y:612})).toBe(true);
  expect(containsLayer(ink,{x:862,y:500})).toBe(false);
  expect(layerSize({...ink,lines:[[42,13]]})).toMatchObject({w:38,h:38});
});
