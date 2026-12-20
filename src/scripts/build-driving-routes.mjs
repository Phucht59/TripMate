// Run manually from src with Node 24 and an OSRM car endpoint.
// Only the public catalog is used. No trips, accounts or device locations.
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { catalog } from '../services/api/src/catalog.ts';
import assert from 'node:assert/strict';

const base=process.env.OSRM_URL;
assert(base,'Set OSRM_URL to an OSRM endpoint you can use for route generation');
const places=[...catalog.values()].filter(p=>p.coordinates);
const dir='apps/web/public/assets/routes';
const results=new Map();
for(let i=0;i<places.length-1;i++){
  // Each excursion starts and ends at the same place. Allow U-turns at stops.
  const stops=[places[i],...places.slice(i+1).flatMap(p=>[p,places[i]])];
  const coords=stops.map(p=>[...p.coordinates].reverse().join(',')).join(';');
  if(i)await pause(3000);
  const res=await fetch(base+'/route/v1/driving/'+coords+'?steps=true&continue_straight=false&overview=false&geometries=geojson',{
    headers:{'User-Agent':'TripMate/1.0 (https://heytripmate.me)'},signal:AbortSignal.timeout(60000)
  });
  assert(res.ok,String(res.status));
  const {routes,code,waypoints}=await res.json();
  assert.equal(code,'Ok');
  assert.equal(routes[0].legs.length,stops.length-1);
  for(const [j,leg] of routes[0].legs.entries()){
    const from=stops[j],to=stops[j+1];
    const delta=[];
    let x=0,y=0;
    for(const step of leg.steps)for(const [lon,lat] of step.geometry.coordinates){
      const a=Math.round(lon*1e5),b=Math.round(lat*1e5);
      if(a!==x||b!==y)delta.push(a-x,b-y);
      x=a;y=b;
    }
    assert(delta.length>=4 && leg.distance>0 && leg.duration>0);
    const id=from.id+'--'+to.id;
    results.set(id,{from:from.coordinates,to:to.coordinates,meters:Math.round(leg.distance),
      seconds:Math.round(leg.duration),offsets:waypoints.slice(j,j+2).map(w=>Math.round(w.distance)),delta});
    console.log(id,leg.distance,delta.length/2);
  }
}
assert.equal(results.size,places.length*(places.length-1));
await mkdir(dir,{recursive:true});
for(const [id,data] of results)await writeFile(dir+'/'+id+'.json',JSON.stringify(data)+'\n');
