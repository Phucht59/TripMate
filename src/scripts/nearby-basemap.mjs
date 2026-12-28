// One-off, offline conversion. Input is an OSM Overpass "out geom" response.
// See docs/tripmate-design/Ban-do-khu-vuc.md for the exact query, source and licence.
// Keep only simplified public road, water and green-space geometry, never node metadata.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const file=JSON.parse(await readFile(process.argv[2],'utf8'));
const layers={green:'',water:'',local:'',street:'',avenue:''};
const point=({lon,lat})=>[Math.round((lon-108.415)*108800),Math.round((11.957-lat)*111200)];
function trace(geometry){
  const line=geometry.map(point);
  // Drop intermediate vertices within two metres of the line joining the ends.
  const path=[line[0]];
  function draw(a,b){
    const [x,y]=line[a],dx=line[b][0]-x,dy=line[b][1]-y;
    let split,limit=2;
    for(let i=a+1;i<b;i++){
      const u=line[i][0]-x,v=line[i][1]-y;
      const fraction=Math.min(1,Math.max(0,(u*dx+v*dy)/(dx*dx+dy*dy||1)));
      const deviation=Math.hypot(u-dx*fraction,v-dy*fraction);
      if(deviation>limit){limit=deviation;split=i}
    }
    if(split){draw(a,split);draw(split,b)}
    else path.push(line[b]);
  }
  draw(0,line.length-1);
  return 'M'+path.join(' ');
}
const lake=file.elements.find(e=>e.type==='relation' && e.id===2390139);
assert.equal(lake.tags.name,'Hồ Xuân Hương');
const rings=new Set(lake.members.map(member=>member.ref));
for(const item of file.elements){
  const {type,id,tags:t,geometry:g}=item;
  if(type!=='way'||rings.has(id)||!g?.length)continue;
  if(t.highway){
    const kind=/^(primary|secondary)/.test(t.highway)?'avenue':
      /^tertiary|^unclassified/.test(t.highway)?'street':'local';
    layers[kind]+=trace(g);
  }else if(item.nodes[0]===item.nodes.at(-1)){
    layers[t.natural==='water'?'water':'green']+=trace(g)+'Z';
  }
}
for(const {geometry} of lake.members){
  assert.deepEqual(geometry[0],geometry.at(-1));
  layers.water+=trace(geometry)+'Z';
}
const data={attribution:'© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright',
  date:file.osm3s.timestamp_osm_base,...layers};
await writeFile(new URL('../apps/web/src/features/nearby/dalat.json',import.meta.url),JSON.stringify(data)+'\n');
