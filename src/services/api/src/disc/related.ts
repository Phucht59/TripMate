import {catalog,discoverable,type Place} from '../catalog.ts';
import {pinMeters} from '../place-detail.ts';
import {catalogCover} from './catalog-covers.ts';
import {catalogLinks} from './catalog-links.ts';
import {themes} from './evidence.ts';
import type {Candidate} from './rank.ts';

const descriptions:Record<string,string>={
  sea:'cảnh biển',nature:'thiên nhiên',architecture:'kiến trúc',
  cafe:'quán cà phê',food:'món ăn',hotel:'nơi lưu trú',
};
const photos=new Map<string,{category:string;digest:string}>(catalogLinks.photos.map(row=>[row.id,row]));
const links=new Map<string,string>();
for(const {left,right,family} of catalogLinks.edges){
  links.set(left+'|'+right,family);
  links.set(right+'|'+left,family);
}
export const visualVersion=()=>process.env.TRIPMATE_DISC_VISION==='off' || process.env.TRIPMATE_DISC_CATALOG_VISUALS==='off'?'off':catalogLinks.version;
function currentPhoto(p:Place){
  const pin=photos.get(p.id);
  return pin?.category===p.category && catalogCover(pin.digest)===p.photo;
}
function visual(from:Place,to:Place){
  if(visualVersion()==='off' || !currentPhoto(from) || !currentPhoto(to))return;
  const group=links.get(from.id+'|'+to.id);
  return group && descriptions[group];
}
export function visibleAnchor(id?:string){
  const p=id && catalog.get(id);
  return p && discoverable(p)?p:undefined;
}

// A single decision for both ranking and the reason shown after authorization.
// Only pins from the editorial catalog can carry a geographic distance.
export function relation(anchor:Place,item:Candidate){
  if(!discoverable(anchor) || item.type==='notice')return;
  const other=item.kind==='place'?visibleAnchor(item.id):undefined;
  if(item.kind==='place' && (!other || other.id===anchor.id))return;
  if(item.place===anchor.id)return {context:1,reason:'Cùng địa điểm'};
  if(item.area===anchor.destination || item.areas?.includes(anchor.destination)){
    const meters=other && other.region===anchor.region?pinMeters(anchor,other):undefined;
    if(meters!==undefined && meters<=3000){
      const amount=meters<100?'Dưới 100 m':meters<950?'Khoảng '+Math.round(meters/100)*100+' m':
        'Khoảng '+(meters/1000).toFixed(1).replace('.',',')+' km';
      return {context:.9-.2*meters/3000,reason:amount+' giữa hai ghim · '+anchor.destination};
    }
    return {context:.65,reason:'Cùng điểm đến · '+anchor.destination};
  }
  const scene=other && visual(anchor,other);
  if(scene)return {context:.55,reason:'Ảnh tương tự · '+scene+' ở '+other.destination};
  const shared=themes(anchor.name+' '+anchor.category).find(t=>item.topics.includes(t));
  if(shared)return {context:.15,reason:'Cùng chủ đề · '+shared};
}
