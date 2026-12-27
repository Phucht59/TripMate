import {describe,it,expect} from 'vitest';
import {shade,looks} from './photoPrint';
import {hitLetter,newMark} from './storyScene';

describe('Photo treatments',()=>{
  const pixels=()=>new Uint8ClampedArray([92,101,44,255,226,176,211,99]);
  it('preserves the original, including alpha, at strength zero',()=>{
    for(const look of looks){
      const copy=pixels();
      shade(copy,look,0);
      expect(copy).toEqual(pixels());
    }
    const copy=pixels();
    shade(copy,'original',100);
    expect(copy).toEqual(pixels());
  });
  it('does not clip alpha when developing or overshoot the strength bounds',()=>{
    for(const look of looks.slice(1)){
      const toned=pixels(),limited=pixels(),off=pixels();
      shade(toned,look,100);
      shade(limited,look,111);
      shade(off,look,-15);
      expect(toned).not.toEqual(pixels());
      expect(toned).toEqual(limited);
      expect(off).toEqual(pixels());
      expect([toned[3],toned[7]]).toEqual([255,99]);
    }
  });
  it('uses opposite warm and cool channel shifts on neutral midtones',()=>{
    const warm=new Uint8ClampedArray([128,128,128,255]),cool=warm.slice();
    shade(warm,'sun',100);shade(cool,'sea',100);
    expect(warm[0]).toBeGreaterThan(warm[2]);
    expect(cool[0]).toBeLessThan(cool[2]);
  });
});
describe('Travel stickers',()=>{
  it('allows the photo to be dragged through the empty corners of a tilted label',()=>{
    const box={left:0,top:0,w:240,h:240,angle:Math.PI/4,width:280,height:60};
    expect(hitLetter(box,{x:40,y:40})).toBe(true);
    expect(hitLetter(box,{x:200,y:200})).toBe(true);
    expect(hitLetter(box,{x:40,y:200})).toBe(false);
    expect(hitLetter(box,{x:200,y:40})).toBe(false);
  });
  it('starts each of the four layers at a distinct spot with independent text',()=>{
    const layers=[0,1,2,3].map(i=>newMark('ticket',i,false));
    layers[1].text='Hội An';
    expect(layers[0].text).not.toBe(layers[1].text);
    expect(new Set(layers.map(l=>l.y)).size).toBe(4);
    expect(layers.every(l=>l.badge && l.mark==='ticket')).toBe(true);
  });
});
