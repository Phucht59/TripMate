// Offline only. The index keeps just enough information to compare local
// fixtures. No thumbnails, fingerprints or author IDs enter the blind manifest.
import sharp from 'sharp';
import {distance} from '../../services/api/src/disc/evidence.ts';
import {inspect} from '../../services/api/src/disc/photos.ts';
import {similarText,textSketch} from '../../services/api/src/disc/text.ts';

function index(){
  const postings=new Map();
  let comparisons=0;
  return (keys,entry,visit,insert=keys)=>{
    const prior=new Set();
    for(const k of keys)for(const r of postings.get(k)??[])prior.add(r);
    for(const k of insert){
      const rows=postings.get(k)??[];
      rows.push(entry);
      postings.set(k,rows);
    }
    comparisons+=prior.size;
    // Refuse unexpectedly dense inputs instead of silently ignoring pairs.
    if(comparisons>5_000_000)throw Error('too many similarity candidates, review repeated material');
    prior.forEach(visit);
  };
}

export function contentSketch(row){
  const body=row.guide?[row.guide.title,row.body,row.guide.tips,...row.guide.itinerary.map(d=>d.label)].join(' '):row.body;
  return textSketch(body);
}

export function linkText(samples,link){
  const sketches=new Map(),lookup=index();
  let comparisons=0,matched=0;
  samples.forEach((row,i)=>{
    const sketch=contentSketch(row);
    if(!sketch)return;
    if(sketches.has(sketch)){link(i,sketches.get(sketch));matched++;return}
    sketches.set(sketch,i);
    // Two sorted sets of 24 with 17 shared shingles must intersect within
    // their first eight values. Always confirm with the production comparator.
    lookup(sketch.slice(0,64).match(/.{8}/g),{sketch,i},prior=>{
      comparisons++;
      if(similarText(sketch,prior.sketch)){link(i,prior.i);matched++}
    });
  });
  return {comparisons,matched};
}

function closeColors(a,b){
  let error=0;
  for(let i=0;i<a.length;i++)error+=(a[i]-b[i])**2;
  return error<=a.length*8**2;
}
// Crop the normalized thumbnail only. Never compare two
// crops to one another, which could group frames by just a common detail.
const centers=[6,11,17,22].map(m=>[m,m,m]);
const views=[...centers,[11,0,11],[11,22,11],[11,11,0],[11,11,22]];
async function cropView(thumbnail,[margin,left,top]){
  const size=224-2*margin;
  const patch=sharp(thumbnail.data,{raw:thumbnail.info}).extract({left,top,width:size,height:size});
  const colors=await patch.clone().resize(8,8,{fit:'fill'}).removeAlpha().raw().toBuffer();
  const tiny=await patch.greyscale().resize(9,8,{fit:'fill'}).raw().toBuffer();
  let hash='';
  for(let y=0;y<8;y++){
    let byte=0;
    for(let x=0;x<8;x++)byte=byte*2+Number(tiny[y*9+x]>tiny[y*9+x+1]);
    hash+=byte.toString(16).padStart(2,'0');
  }
  return {hash,colors};
}
const lowDetail=hash=>Math.min(distance(hash,'0'.repeat(16)),distance(hash,'f'.repeat(16)))<5;
export function photoIndex(mode='offset'){
  // Test-only ablations. pack() always uses every view.
  const boundsList={original:[],center:centers,offset:views}[mode];
  if(!Array.isArray(boundsList))throw Error('unknown comparison mode');
  const lookup=index(),parent=new Map(),exact=new Map();
  const find=id=>{
    while(id!==parent.get(id)){parent.set(id,parent.get(parent.get(id)));id=parent.get(id)}
    return id;
  };
  const stats={decoded:0,comparisons:0,exact:0,near:0,cropLinks:0,lowDetail:0};
  function addView(alias,{hash,colors},crop){
    // At distance <=4 at least one of five disjoint bands matches exactly.
    const bands=hash.match(/.{1,4}/g).slice(0,3).concat(hash.slice(12,14),hash.slice(14));
    const keys=bands.map((v,i)=>i+'|'+v);
    const cropped=keys.map(key=>'crop|'+key);
    lookup(crop?keys:keys.concat(cropped),{alias,hash,colors,crop},prior=>{
      if(alias===prior.alias || find(alias)===find(prior.alias))return;
      stats.comparisons++;
      if(distance(hash,prior.hash)>4 || !closeColors(colors,prior.colors))return;
      parent.set(find(alias),find(prior.alias));
      stats.near++;
      if(crop||prior.crop)stats.cropLinks++;
    },crop?cropped:keys);
  }
  return {
    stats,
    async add(alias,pixelKey,bytes){
      if(exact.has(pixelKey)){
        parent.set(alias,exact.get(pixelKey));stats.exact++;return;
      }
      parent.set(alias,alias);
      exact.set(pixelKey,alias);
      const {hash,thumbnail}=await inspect(bytes);
      stats.decoded++;
      const colors=await sharp(thumbnail).resize(8,8,{fit:'fill'}).removeAlpha().raw().toBuffer();
      // Avoid pooling unrelated flat frames by a degenerate gradient hash.
      if(lowDetail(hash)){stats.lowDetail++;return}
      addView(alias,{hash,colors},false);
      if(!boundsList.length)return;
      const rgb=await sharp(thumbnail).raw().toBuffer({resolveWithObject:true});
      for(const bounds of boundsList){
        const view=await cropView(rgb,bounds);
        if(!lowDetail(view.hash))addView(alias,view,true);
      }
    },
    groups(){return new Map([...parent.keys()].map(alias=>[alias,find(alias)]))}
  };
}
