import { useEffect, useState } from 'react';

const radians=Math.PI/180;
export function mercator(lat:number){
  return Math.asinh(Math.tan(Math.max(-85.051129,Math.min(85.051129,lat))*radians))/radians;
}
export function fromPixel(center:[number,number],dx:number,dy:number,scale:number):[number,number] {
  const y=mercator(center[0])-dy/scale;
  const latitude=Math.atan(Math.sinh(y*radians))/radians;
  return [Math.max(-85,Math.min(85,latitude)),((center[1]+dx/scale+540)%360+360)%360-180];
}

type Tile={url:string;x:number;y:number;size:number};
type Bitmap=Tile & {image:HTMLImageElement};

// Coordinates in Mercator degrees. Only request tiles intersecting the settled viewport.
export function viewportTiles(left:number,top:number,scale:number,w:number,h:number){
  const z=Math.max(0,Math.min(19,Math.round(Math.log2(scale*360/256))));
  const count=2**z,step=360/count,size=step*scale;
  const x0=(left+180)/step,y0=(180-top)/step;
  const tiles:Tile[]=[];
  for(let i=Math.floor(x0);i<x0+w/size;i++){
    for(let j=Math.max(0,Math.floor(y0));j<Math.min(count,y0+h/size);j++){
      const x=(i%count+count)%count;
      tiles.push({url:'https://tile.openstreetmap.org/'+z+'/'+x+'/'+j+'.png',x:(i-x0)*size,y:(j-y0)*size,size});
    }
  }
  return tiles;
}

export function useStreetTiles(enabled:boolean,left:number,top:number,scale:number,w:number,h:number){
  const key=enabled && scale>0 && w && h ? JSON.stringify([left,top,scale,w,h]) : '';
  const [result,setResult]=useState<{key:string;tiles:Bitmap[]}>();
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!key)return;
    let active=true;
    let timeout:ReturnType<typeof setTimeout>;
    const timer=setTimeout(()=>{
      const args:[number,number,number,number,number]=JSON.parse(key);
      const tiles=viewportTiles(...args);
      timeout=setTimeout(()=>{if(active)setResult({key,tiles:[]});},12000);
      void Promise.all(tiles.map(async tile=>{
        const image=new Image();
        image.referrerPolicy='strict-origin-when-cross-origin';
        image.src=tile.url;
        await image.decode();
        return {...tile,image};
      })).then(images=>{if(active)setResult({key,tiles:images});})
        .catch(()=>{if(active)setResult({key,tiles:[]});}).finally(()=>clearTimeout(timeout));
    },320);
    return ()=>{active=false;clearTimeout(timer);clearTimeout(timeout);};
  },[key,attempt]);
  const tiles=key && result?.key===key?result.tiles:undefined;
  // While dragging, translate already visible tiles until the new viewport settles.
  let preview:Bitmap[]|undefined;
  if(key && !tiles && result?.tiles.length){
    const [x,y,previousScale]=JSON.parse(result.key);
    if(previousScale===scale){
      const dx=(x-left)*scale,dy=(top-y)*scale;
      if(Math.abs(dx)<w && Math.abs(dy)<h)preview=result.tiles.map(tile=>({...tile,x:tile.x+dx,y:tile.y+dy}));
    }
  }
  return {tiles,preview,
    retry:()=>{setResult(undefined);setAttempt(n=>n+1);}};
}
