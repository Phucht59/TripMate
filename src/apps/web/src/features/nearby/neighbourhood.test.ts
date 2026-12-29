import {expect,it} from 'vitest';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {fitNeighbourhood,neighbourhood,placeArea} from './neighbourhood';

const origin={id:'dalat-palace',coordinates:[11.937583,108.440478] as [number,number],photo:''};
const locations:[number,number][]=[[11.940009,108.442085],[11.941792,108.439506],[11.94461,108.43756],[11.9443,108.435835]];
const places:CatalogPlace[]=locations.map((coordinates,i)=>({
  coordinates,name:'Café',photo:'',category:'Cà phê',region:'',destination:'Đà Lạt',
  nearby:{anchor:'Dalat Palace',origin,meters:500},id:i?String(i):'vn-thuy-ta',
}));

it('places the public origin and separates nearby markers without moving their true points',()=>{
  const points=neighbourhood(places)!;
  for(const [w,h] of [[288,136],[358,154],[416,179],[714,270],[452,434],[632,500]]){
    const view=fitNeighbourhood(points,w,h)!;
    expect(view.pins.length).toBe(5);
    expect(view.pins[1].spot.x).toBeGreaterThan(view.pins[0].spot.x);
    expect(view.pins[1].spot.y).toBeLessThan(view.pins[0].spot.y);
    for(const [i,pin] of view.pins.entries()){
      expect(Math.min(pin.x,pin.y,w-pin.x,h-pin.y)).toBeGreaterThanOrEqual(22);
      if(i){
        const start=view.pins[0];
        expect(Math.hypot(pin.x-start.x,pin.y-start.y+13)).toBeGreaterThanOrEqual(30);
        expect(pin.x>=144 || pin.y<=h-66).toBe(true);
      }
      for(const other of view.pins.slice(1,i))expect(Math.max(Math.abs(pin.x-other.x),Math.abs(pin.y-other.y))).toBeGreaterThanOrEqual(44);
    }
  }
});
it('keeps every actual venue and its leader in the correct touch target across phone widths',()=>{
  const points=neighbourhood(places)!;
  for(let w=280;w<=460;w++){
    const view=fitNeighbourhood(points,w,Math.max(136,w*.43))!;
    expect(view.pins).toHaveLength(5);
    for(const pin of view.pins.slice(1)){
      expect(Math.hypot(pin.x-pin.spot.x,pin.y-pin.spot.y)).toBeLessThanOrEqual(17.001);
    }
  }
  // A single spot shared by two venues cannot have two independent actions.
  expect(fitNeighbourhood([points[0],points[1],points[1]],358,154)).toBeUndefined();
});
it('falls back to the location list for incomplete or mixed locations and outside this map',()=>{
  for(const coordinates of [null,undefined,[0,0],[11.9,108.44],[10,105]] as const){
    expect(neighbourhood([{...places[0],coordinates:coordinates?[...coordinates]:coordinates}])).toBeUndefined();
  }
  expect(neighbourhood([{...places[0],nearby:{anchor:'Dalat Palace',meters:500}}])).toBeUndefined();
  expect(neighbourhood([...places,{...places[0],nearby:{anchor:'Other',meters:500}}])).toBeUndefined();
  expect(fitNeighbourhood(neighbourhood(places)!,0,0)).toBeUndefined();
});
it('never transfers a location note to a changed pin',()=>{
  expect(placeArea(places[0])).toBe('Ven hồ Xuân Hương');
  expect(placeArea({...places[0],coordinates:locations[1]})).toBeUndefined();
  expect(placeArea({...places[0],id:'different'})).toBeUndefined();
});
