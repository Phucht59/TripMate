import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {hasCoordinates} from '@/lib/placeCoordinates';

type Point=[number,number];
// Local planar metres for this small sheet only. Match scripts/nearby-basemap.mjs.
// The server remains the source of all displayed distances.
function project([lat,lon]:Point){
  return {x:(lon-108.415)*108800,y:(11.957-lat)*111200};
}
export function neighbourhood(places:CatalogPlace[]){
  const origin=places[0]?.nearby?.origin;
  if(!origin || !hasCoordinates(origin.coordinates) || places.length>8)return;
  const points=[project(origin.coordinates)];
  for(const p of places){
    if(p.nearby?.origin?.id!==origin.id || !hasCoordinates(p.coordinates))return;
    points.push(project(p.coordinates));
  }
  // Omit the preview outside the drawing. A fully usable list and the regular
  // Map action remain available with an older server or a missing geometry file.
  if(points.some(({x,y})=>x<200 || x>5560 || y<200 || y>3350))return;
  return points;
}

// Curated neighbourhood descriptions. A nearby street is not a street address.
// Suppress the hint if the catalogue pin changes. See Ban-do-khu-vuc.md.
const areas=new Map<string,[number,number,string]>([
  ['vn-thuy-ta',[11.940009,108.442085,'Ven hồ Xuân Hương']],
  ['vn-thanh-thuy',[11.941792,108.439506,'Gần Trần Quốc Toản']],
  ['vn-100-roofs-cafe',[11.94461,108.43756,'Gần Phan Bội Châu']],
  ['vn-ca-phe-tung',[11.9443,108.435835,'Khu Hòa Bình']],
]);
export function placeArea(place:CatalogPlace){
  const area=areas.get(place.id);
  if(area && place.coordinates?.[0]===area[0] && place.coordinates[1]===area[1])return area[2];
}

type Position={x:number;y:number};
export function fitNeighbourhood(points:Position[],width:number,height:number){
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const scale=Math.min((width-84)/Math.max(right-left,540),(height-(height>350?112:46))/Math.max(bottom-top,430));
  if(!(scale>0))return;
  const w=width/scale,h=height/scale;
  if(w>5750 || h>3540)return;
  const x=Math.min(5750-w,Math.max(0,(left+right-w)/2));
  const y=Math.min(3540-h,Math.max(0,(top+bottom-h)/2));
  const screen=(p:Position)=>({x:(p.x-x)*scale,y:(p.y-y)*scale});
  // The 44px button must contain the real dot as well as the displaced
  // number. Leave 5px inside its radius for the dot, stroke and rounding.
  const target=44, maxOffset=target/2-5;
  const start=screen(points[0]);
  const pins=[{...start,spot:start}];
  const queue=points.slice(1).map((point,index)=>({spot:screen(point),index})).sort((a,b)=>a.spot.y-b.spot.y);
  for(const {spot,index} of queue){
    const choices=[spot];
    for(const radius of [3,6,9,12,15,maxOffset]){
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6;
        choices.push({x:spot.x+radius*Math.cos(angle),y:spot.y+radius*Math.sin(angle)});
      }
    }
    // Leave space for each unplaced neighbour to reach its own dot. In a
    // dense pair both labels can move a little instead of pushing the last
    // dot outside its hit target. Fall back to the list if neither can fit.
    const pos=choices.find(p=>p.x>=22 && p.x<=width-22 && p.y>=22 && p.y<=height-22 &&
      (p.x>=144 || p.y<=height-66) &&
      Math.hypot(p.x-start.x,p.y-start.y+13)>=30 &&
      queue.every(other=>index===other.index ||
        Math.max(Math.abs(p.x-other.spot.x),Math.abs(p.y-other.spot.y))>=target-maxOffset) &&
      pins.slice(1).every(a=>Math.abs(a.x-p.x)>=target || Math.abs(a.y-p.y)>=target));
    if(!pos)return;
    pins[index+1]={...pos,spot};
  }
  // A water label only appears inside its own feature with enough free space.
  const lake=screen(project([11.94095,108.4430]));
  const name=lake.x>62 && lake.x<width-62 && lake.y>26 && lake.y<height-36 &&
    pins.every(p=>Math.abs(p.x-lake.x)>84 || Math.abs(p.y-lake.y)>37) ? lake : undefined;
  // Short stretches of straight road, positioned in geographic coordinates.
  const roads=width<440 || height<340 ? [] : [
    {point:project([11.94175,108.43667]),angle:58,road:'Lê Đại Hành'},
    {point:project([11.94106,108.43845]),angle:-50,road:'Trần Quốc Toản'},
    {point:project([11.93816,108.44310]),angle:17,road:'Hồ Tùng Mậu'},
  ].map(({point,...props})=>({...screen(point),...props})).filter(p=>
    p.x>55 && p.x<width-55 && p.y>57 && p.y<height-55 &&
    (!name || Math.hypot(p.x-name.x,p.y-name.y)>120) &&
    pins.every(pin=>Math.hypot(pin.x-p.x,pin.y-p.y)>74));
  return {viewBox:[x,y,w,h].join(' '),pins,name,roads};
}
